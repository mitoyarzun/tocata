/* tocata-receiver: plays the sound that another computer sends.
 *
 *   tocata-receiver <host> <port> [--seconds <n>] [--null]
 *
 * The input is TCP: 16-bit little-endian stereo at 44.1 kHz, no header. The
 * output is esd, the sound server of Maemo 4.1. The esd protocol is a short
 * header and then samples, so there is no library to link.
 *
 * One thread, one ring buffer, one poll loop. The sound starts when the ring
 * is full. If the ring gets empty, that is a dropout: the program counts it
 * and fills the ring again before it goes on. When the ring is full, it stops
 * reading, so TCP slows the sender to the speed of the sound chip.
 *
 * Each second it prints one CSV line: the numbers for the sound test. --null
 * takes the samples at the right speed and plays nothing. It is for tests and
 * to measure the network alone. */
#include <errno.h>
#include <fcntl.h>
#include <netdb.h>
#include <poll.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/time.h>
#include <sys/un.h>
#include <unistd.h>

#define RATE 44100
#define FRAME 4                  /* two channels of 16 bits */
#define BYTES_PER_S (RATE * FRAME)
#define RING (2 * BYTES_PER_S)   /* 2 seconds */
#define CHUNK 4096

static unsigned char ring[RING];
static size_t head, fill;        /* head: the next byte to play */
static volatile sig_atomic_t stop;

static void on_signal(int sig) { (void)sig; stop = 1; }

static double now(void)
{
    struct timeval t;
    gettimeofday(&t, NULL);
    return t.tv_sec + t.tv_usec / 1e6;
}

static void die(const char *what)
{
    fprintf(stderr, "tocata-receiver: %s: %s\n", what, strerror(errno));
    exit(1);
}

static int write_all(int fd, const void *data, size_t len)
{
    const char *p = data;
    while (len > 0) {
        ssize_t n = write(fd, p, len);
        if (n < 0 && errno == EINTR)
            continue;
        if (n <= 0)
            return -1;
        p += n;
        len -= (size_t)n;
    }
    return 0;
}

static int connect_tcp(const char *host, const char *port)
{
    struct addrinfo hints, *list, *a;
    int fd = -1;
    memset(&hints, 0, sizeof hints);
    hints.ai_socktype = SOCK_STREAM;
    if (getaddrinfo(host, port, &hints, &list) != 0) {
        errno = EHOSTUNREACH;
        return -1;
    }
    for (a = list; a && fd < 0; a = a->ai_next) {
        fd = socket(a->ai_family, a->ai_socktype, a->ai_protocol);
        if (fd >= 0 && connect(fd, a->ai_addr, a->ai_addrlen) < 0) {
            close(fd);
            fd = -1;
        }
    }
    freeaddrinfo(list);
    return fd;
}

static int connect_unix(const char *path)
{
    struct sockaddr_un a;
    int fd = socket(AF_UNIX, SOCK_STREAM, 0);
    if (fd < 0 || strlen(path) >= sizeof a.sun_path)
        return -1;
    memset(&a, 0, sizeof a);
    a.sun_family = AF_UNIX;
    strcpy(a.sun_path, path);
    if (connect(fd, (struct sockaddr *)&a, sizeof a) < 0) {
        close(fd);
        return -1;
    }
    return fd;
}

/* Open a stream on esd. The numbers are from esd.h. */
static int open_esd(void)
{
    enum { ENDIAN_KEY = ('E' << 24) + ('N' << 16) + ('D' << 8) + 'N', STREAM_PLAY = 3, BITS16_STEREO_PLAY = 0x1021 };
    unsigned char key[16];
    char path[64], name[128];
    int head_ints[3] = { STREAM_PLAY, BITS16_STEREO_PLAY, RATE };
    int endian = ENDIAN_KEY, ok = 0, fd, auth;
    const char *home = getenv("HOME");

    fd = connect_unix("/tmp/.esd/socket");
    if (fd < 0) {
        snprintf(path, sizeof path, "/tmp/.esd-%d/socket", (int)getuid());
        fd = connect_unix(path);
    }
    if (fd < 0)
        fd = connect_tcp("127.0.0.1", "16001");
    if (fd < 0)
        return -1;

    memset(key, 0, sizeof key);
    if (home) {
        char file[256];
        snprintf(file, sizeof file, "%s/.esd_auth", home);
        auth = open(file, O_RDONLY);
        if (auth >= 0) {
            if (read(auth, key, sizeof key) != (ssize_t)sizeof key)
                memset(key, 0, sizeof key);
            close(auth);
        }
    }
    memset(name, 0, sizeof name);
    strcpy(name, "tocata");
    if (write_all(fd, key, sizeof key) < 0 || write_all(fd, &endian, sizeof endian) < 0 ||
        recv(fd, &ok, sizeof ok, MSG_WAITALL) != (ssize_t)sizeof ok || ok != 1 ||
        write_all(fd, head_ints, sizeof head_ints) < 0 || write_all(fd, name, sizeof name) < 0) {
        close(fd);
        errno = EACCES;
        return -1;
    }
    return fd;
}

/* The first number after key in a file of /proc, or -1. */
static long proc_number(const char *file, const char *key)
{
    char line[256];
    long v = -1;
    FILE *f = fopen(file, "r");
    if (!f)
        return -1;
    while (v < 0 && fgets(line, sizeof line, f))
        if (!strncmp(line, key, strlen(key)))
            v = strtol(line + strlen(key), NULL, 10);
    fclose(f);
    return v;
}

/* The part of the time since the last call when the CPU was busy, in percent. */
static int cpu_busy(void)
{
    static unsigned long long last_total, last_idle;
    unsigned long long v[8] = { 0 }, total = 0, idle;
    int i, pct = 0;
    FILE *f = fopen("/proc/stat", "r");
    if (!f)
        return -1;
    if (fscanf(f, "cpu %llu %llu %llu %llu %llu %llu %llu %llu", v, v + 1, v + 2, v + 3, v + 4, v + 5, v + 6, v + 7) < 4) {
        fclose(f);
        return -1;
    }
    fclose(f);
    for (i = 0; i < 8; i++)
        total += v[i];
    idle = v[3] + v[4]; /* idle and waiting for the disk */
    if (last_total && total > last_total)
        pct = (int)(100 - 100 * (idle - last_idle) / (total - last_total));
    last_total = total;
    last_idle = idle;
    return pct;
}

int main(int argc, char **argv)
{
    int in, out = -1, null = 0, playing = 0, ended = 0, dropouts = 0, i;
    double start, next_line, limit = 0, null_due = 0, sound_start = 0;
    unsigned long long received = 0, played = 0;
    size_t lowest = RING;

    if (argc < 3) {
        fprintf(stderr, "usage: tocata-receiver <host> <port> [--seconds <n>] [--null]\n");
        return 2;
    }
    for (i = 3; i < argc; i++) {
        if (!strcmp(argv[i], "--null"))
            null = 1;
        else if (!strcmp(argv[i], "--seconds") && i + 1 < argc)
            limit = atof(argv[++i]);
    }
    signal(SIGPIPE, SIG_IGN);
    signal(SIGINT, on_signal);
    signal(SIGTERM, on_signal);

    in = connect_tcp(argv[1], argv[2]);
    if (in < 0)
        die("cannot connect to the sender");
    if (!null) {
        out = open_esd();
        if (out < 0)
            die("cannot open a stream on esd");
        fcntl(out, F_SETFL, O_NONBLOCK);
    }
    fcntl(in, F_SETFL, O_NONBLOCK);

    puts("second,buffer_ms,lowest_ms,dropouts,cpu_busy_pct,cpu_khz,rss_kb,mem_free_kb");
    cpu_busy();
    start = now();
    next_line = start + 1;

    while (!stop && !(ended && fill == 0)) {
        struct pollfd p[2];
        double t = now();
        int wait = (int)((next_line - t) * 1000) + 1;

        if (limit > 0 && t - start >= limit)
            break;
        if (!playing && (fill == RING || (ended && fill > 0))) {
            playing = 1;
            null_due = t;
            if (sound_start == 0)
                sound_start = t;
        }
        p[0].fd = ended || fill == RING ? -1 : in;
        p[0].events = POLLIN;
        p[1].fd = playing && !null ? out : -1;
        p[1].events = POLLOUT;
        p[0].revents = p[1].revents = 0;
        if (null && playing && wait > 10)
            wait = 10;
        if (poll(p, 2, wait < 0 ? 0 : wait) < 0 && errno != EINTR)
            die("poll");

        if (p[0].revents) {
            size_t tail = (head + fill) % RING;
            size_t room = RING - fill;
            ssize_t n;
            if (room > RING - tail)
                room = RING - tail;
            n = read(in, ring + tail, room > CHUNK * 4 ? CHUNK * 4 : room);
            if (n > 0) {
                fill += (size_t)n;
                received += (unsigned long long)n;
            } else if (n == 0 || (errno != EAGAIN && errno != EINTR)) {
                ended = 1;
            }
        }
        if (playing) {
            size_t want = 0;
            ssize_t n = 0;
            t = now();
            if (null)
                want = t > null_due ? (size_t)((t - null_due) * RATE) * FRAME : 0;
            else if (p[1].revents)
                want = CHUNK;
            if (want > 0 && fill == 0 && !ended) {
                dropouts++;
                playing = 0; /* fill the ring again */
            } else if (want > 0 && fill > 0) {
                size_t len = want < fill ? want : fill;
                if (len > RING - head)
                    len = RING - head;
                n = null ? (ssize_t)len : write(out, ring + head, len);
                if (n < 0 && errno != EAGAIN && errno != EINTR)
                    die("esd closed the stream");
                if (n > 0) {
                    head = (head + (size_t)n) % RING;
                    fill -= (size_t)n;
                    played += (unsigned long long)n;
                    null_due += (double)n / BYTES_PER_S;
                }
            }
            if (fill < lowest && !ended)
                lowest = fill;
        }
        if (now() >= next_line) {
            printf("%.0f,%lu,%lu,%d,%d,%ld,%ld,%ld\n", next_line - start, (unsigned long)(fill * 1000ull / BYTES_PER_S),
                   (unsigned long)(lowest * 1000ull / BYTES_PER_S), dropouts, cpu_busy(),
                   proc_number("/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq", ""),
                   proc_number("/proc/self/status", "VmRSS:"), proc_number("/proc/meminfo", "MemFree:"));
            fflush(stdout);
            lowest = fill;
            next_line += 1;
        }
    }
    {
        double seconds = sound_start > 0 ? now() - sound_start : 0;
        fprintf(stderr, "received %.1f s of sound, played %.1f s in %.1f s, %d dropouts\n",
                (double)received / BYTES_PER_S, (double)played / BYTES_PER_S, seconds, dropouts);
    }
    return dropouts > 0 ? 3 : 0;
}

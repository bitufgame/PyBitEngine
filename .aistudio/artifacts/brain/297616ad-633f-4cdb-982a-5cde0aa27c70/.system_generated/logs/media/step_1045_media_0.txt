/* Shared 2D Sutherland-Hodgman polygon clipper against [bx0, bx1] x [by0, by1]. */
#ifndef PBE_CLIP_INC
#define PBE_CLIP_INC

#include <string.h>

static inline int PbeClipPolyToBox(const float *in_xy, int in_n,
                                   float bx0, float by0, float bx1, float by1,
                                   float *out_xy, int max_n)
{
    float buf_a[32], buf_b[32];
    int n = in_n;
    if (n <= 0 || max_n <= 0 || max_n > 16 || n > max_n) return 0;
    memcpy(buf_a, in_xy, (size_t)n * 2u * sizeof(float));
    for (int edge = 0; edge < 4; ++edge) {
        int out_n = 0;
        if (n < 3) return 0;
        for (int i = 0; i < n; ++i) {
            const int j = (i + 1) % n;
            const float x0 = buf_a[2 * i], y0 = buf_a[2 * i + 1];
            const float x1 = buf_a[2 * j], y1 = buf_a[2 * j + 1];
            int in0 = 0, in1 = 0;
            float ix = 0.0f, iy = 0.0f, t = 0.0f;
            if (edge == 0) { in0 = x0 >= bx0; in1 = x1 >= bx0; }
            else if (edge == 1) { in0 = x0 <= bx1; in1 = x1 <= bx1; }
            else if (edge == 2) { in0 = y0 >= by0; in1 = y1 >= by0; }
            else { in0 = y0 <= by1; in1 = y1 <= by1; }
            if (in0 != in1) {
                if (edge == 0) {
                    t = (bx0 - x0) / (x1 - x0);
                    ix = bx0; iy = y0 + t * (y1 - y0);
                } else if (edge == 1) {
                    t = (bx1 - x0) / (x1 - x0);
                    ix = bx1; iy = y0 + t * (y1 - y0);
                } else if (edge == 2) {
                    t = (by0 - y0) / (y1 - y0);
                    ix = x0 + t * (x1 - x0); iy = by0;
                } else {
                    t = (by1 - y0) / (y1 - y0);
                    ix = x0 + t * (x1 - x0); iy = by1;
                }
            }
            if (in0 && in1) {
                if (out_n < max_n) { buf_b[2 * out_n] = x1; buf_b[2 * out_n + 1] = y1; ++out_n; }
            } else if (in0 && !in1) {
                if (out_n < max_n) { buf_b[2 * out_n] = ix; buf_b[2 * out_n + 1] = iy; ++out_n; }
            } else if (!in0 && in1) {
                if (out_n < max_n) { buf_b[2 * out_n] = ix; buf_b[2 * out_n + 1] = iy; ++out_n; }
                if (out_n < max_n) { buf_b[2 * out_n] = x1; buf_b[2 * out_n + 1] = y1; ++out_n; }
            }
        }
        n = out_n;
        memcpy(buf_a, buf_b, (size_t)n * 2u * sizeof(float));
    }
    if (n >= 3) memcpy(out_xy, buf_a, (size_t)n * 2u * sizeof(float));
    return n >= 3 ? n : 0;
}

#endif

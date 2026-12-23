#ifndef PBE_SCENE_H
#define PBE_SCENE_H
/*
 * pbe_scene.h - contratto condiviso tra pbe_rect.dll (scena dei rettangoli)
 * e pbe_dx12.dll (renderer).
 *
 * La scena e' una struct statica dentro pbe_rect.dll. Il renderer ne riceve
 * il puntatore una volta sola (PbeSceneOpen) e poi legge gli array SoA
 * direttamente, senza nessuna chiamata per frame oltre a PbeSceneCompact.
 * Il rect notifica il renderer con un solo puntatore a funzione.
 */
#include <windows.h>
#include <stdint.h>
#include <stddef.h>
#include <stdlib.h>
#include <string.h>

#define MIN_CAPACITY     64u
#define EMPTY_SLOT       (-1)
#define HIDDEN_SLOT      (-2) /* oggetto vivo nella hash, ma assente dal render order */
#define INVALID_SLOT     UINT32_MAX
#define PBE_RECT_PALETTE_MAX 256u

#define PBE_MATERIAL_LIT        0u
#define PBE_MATERIAL_UNLIT      1u
#define PBE_SPACE_WORLD         0u
#define PBE_SPACE_HUD           1u
#define PBE_SPRITE_MATERIAL_BIT 0x08u /* internal, not part of SpriteFlags */
#define PBE_SPRITE_HUD_BIT      0x10u /* internal bit 4 -> bit 28 in GPU tf */
#define PBE_SPRITE_WRAP         0x20u /* internal bit 5 -> bit 29 in GPU tf */
#define PBE_RECT_GPU_UNLIT      0x10000u /* GPU style stream only */
#define PBE_RECT_GPU_HUD        0x20000u /* GPU style stream only */

#define PBE_FLAG_HIDDEN         0x40u    /* explicit user visibility hide bit */
#define PBE_BLEND_ALPHA         0u
#define PBE_BLEND_ADDITIVE      1u
#define PBE_BLEND_MULTIPLY      2u
#define PBE_BLEND_MODE_COUNT    3u
#define PBE_CLIP_RECT_MAX       256u
#define PBE_TEXT_EFFECT_BYTES   32u
#define PBE_TEXT_FLAG_EFFECT    0x04u    /* bit 2 in Text material float -> fetch FX[slot] */

#define PBE_COLORSPACE_SRGB     0u
#define PBE_COLORSPACE_LINEAR   1u

#define PBE_EASE_LINEAR         0u
#define PBE_EASE_IN_QUAD        1u
#define PBE_EASE_OUT_QUAD       2u
#define PBE_EASE_IN_OUT_QUAD    3u
#define PBE_EASE_OUT_CUBIC      4u
#define PBE_EASE_OUT_BACK       5u
#define PBE_EASE_OUT_BOUNCE     6u
#define PBE_EASE_SMOOTHSTEP     7u
#define PBE_EASE_COUNT          8u

#define PBE_ANIM_DONE_GOTO      1u
#define PBE_ANIM_DONE_ALPHA     2u
#define PBE_ANIM_DONE_SIZE      3u

#define PBE_TEXT_ALIGN_LEFT     0u
#define PBE_TEXT_ALIGN_CENTER   1u
#define PBE_TEXT_ALIGN_RIGHT    2u

#define PBE_ATTACH_POS          1u
#define PBE_ATTACH_ROT          2u
#define PBE_ATTACH_ALL          3u

typedef void (*PbeAnimDoneFn)(int32_t id, uint32_t kind);

#define PBE_TONEMAP_NONE        0u
#define PBE_TONEMAP_REINHARD    1u
#define PBE_TONEMAP_ACES        2u

#define PBE_OK                  0
#define PBE_ERR_NOT_INITIALIZED (-1)
#define PBE_ERR_DUPLICATE_ID    (-2)
#define PBE_ERR_NOT_FOUND       (-3)
#define PBE_ERR_OUT_OF_MEMORY   (-4)
#define PBE_ERR_INVALID_ARG     (-5)
#define PBE_ERR_TIMER           (-6)

#define MOVE_X  0x01u
#define MOVE_Y  0x02u
#define MOVE_X_ONLY 0x04u
#define MOVE_Y_ONLY 0x08u
#define SIZE_W  0x01u
#define SIZE_H  0x02u
#define COLOR_R 0x01u
#define COLOR_G 0x02u
#define COLOR_B 0x04u
#define COLOR_A 0x08u

/* Animazioni attive su uno slot. Lo slot sta nella lista "moving" finche'
   almeno un bit e' acceso. */
#define ANIM_MOVE  0x01u
#define ANIM_SIZE  0x02u
#define ANIM_COLOR 0x04u
#define ANIM_ALPHA 0x08u
#define ANIM_PATH  0x10u

#define PATH_NONE   0u
#define PATH_GOTO   1u
#define PATH_FOLLOW 2u

typedef struct SceneMemory {
    void *block;
    int32_t *ids;
    float *x, *y, *w, *h, *corner_radius;
    int32_t *z_index;
    uint8_t *material; /* per instance; never borrowed from the caller */
    float *r, *g, *b, *a;
    struct PbeRectBorderStyle *border_style;
    uint32_t *rgba8;           /* cache GPU-ready: valido solo se rgba8_valid */
    float *vx, *vy;          /* velocita' di spostamento (px/s)              */
    float *sw, *sh;          /* velocita' di ridimensionamento (px/s)        */
    float *alpha_target, *alpha_speed;
    float *path_x, *path_y, *path_speed;
    int32_t *path_target_id;
    uint32_t *path_mask;
    uint8_t *path_mode;
    float **col_data;        /* lista colori RGBA (posseduta dalla scena)    */
    float *col_interval;     /* secondi tra un colore e il successivo        */
    float *col_timer;        /* secondi accumulati dall'ultimo cambio        */
    uint32_t *col_count;     /* numero di colori nella lista                 */
    uint32_t *col_index;     /* colore corrente                              */
    uint8_t *anim;           /* ANIM_* : quali animazioni sono attive        */
    uint8_t *internal;       /* 1 = oggetto interno non esposto via ID */
    int32_t *free_next;
    int32_t *order_pos;
    int32_t *moving_pos;
    uint64_t *dirty_bits;
    uint64_t *dirty_summary;
} SceneMemory;

typedef struct PbeRectBorderStyle {
    float width;
    float r, g, b, a;
    uint32_t flags;
} PbeRectBorderStyle;

_Static_assert(sizeof(PbeRectBorderStyle) == 24u,
               "PbeRectBorderStyle must match the DX12 structured-buffer stride");

typedef struct PbeRectExtrude {
    float height;
    float lean_x;
    float shade_front;
    float shade_side;
    float bevel;
    float pad;
} PbeRectExtrude;

_Static_assert(sizeof(PbeRectExtrude) == 24u,
               "PbeRectExtrude must match the DX12 structured-buffer stride");

typedef PbeRectExtrude PbeExtrude;

#define PBE_RECT_BORDER_ENABLED 0x01u
#define PBE_RECT_BORDER_FILL    0x02u
#define PBE_RECT_ROTATION_SHIFT 2u
#define PBE_RECT_ROTATION_MASK  0x00003FFCu

/* Callback collisioni: riceve gli ID dei due Rect collegati. */
typedef void (*PbeColliderFn)(int32_t rect_id, int32_t collider_id);

/* Eventi che la scena invia al renderer (tutti fuori dal lock). */
enum {
    PBE_NOTIFY_WAKE   = 1,  /* scena cambiata: sveglia il loop              */
    PBE_NOTIFY_RENDER = 2,  /* richiedi un frame (imposta pending + wake)   */
    PBE_NOTIFY_MOTION = 3   /* ricalcola il timer di movimento; 0 = errore  */
};
typedef int (*PbeNotifyFn)(void *ctx, unsigned what);

typedef struct PbeScene {
    CRITICAL_SECTION lock;
    /* Serializza registrazione/rimozione e la copia degli eventi da dispatchare.
       Viene rilasciato prima di chiamare codice Python/utente. */
    CRITICAL_SECTION callback_lock;
    SceneMemory scene;
    UINT32 scene_capacity;
    UINT32 used;
    UINT32 count;
    UINT32 hash_count;       /* solo Rect pubblici, esclude oggetti interni */
    UINT32 free_count;
    int32_t free_top;

    int32_t *hash_block;
    int32_t *hash_ids;
    int32_t *hash_slots;
    UINT32 hash_capacity;

    struct PbeCollider *colliders;
    UINT32 collider_count;
    UINT32 collider_capacity;
    volatile LONG collider_active;
    uint32_t next_debug_id; /* riservato: mantiene stabile il layout condiviso */

    UINT32 *render_order;
    UINT32 render_used;
    UINT32 render_count;
    UINT32 render_capacity;
    UINT32 rounded_count;
    UINT32 border_count;
    UINT32 rotation_count;
    UINT32 z_nonzero_count;
    int material_used; /* sticky until close; enables the style stream with lights */

    /* Solo gli oggetti con velocita' non nulla vengono aggiornati. */
    UINT32 *moving_slots;
    UINT32 moving_count;
    UINT32 moving_capacity;
    uint64_t size_version; /* cambia solo quando w/h di un Rect vengono modificati */
    LARGE_INTEGER qpc_frequency;
    LARGE_INTEGER motion_last_counter;

    UINT32 dirty_words;
    UINT32 dirty_summary_words;
    UINT32 dirty_count;
    int order_full_dirty;
    int instance_full_dirty;
    int rgba8_valid;           /* cache colore RGBA8 coerente con r/g/b/a */
    int border_style_dirty;
    int palette_gpu_enabled;   /* renderer configurato per la corsia palette */
    int palette_active;        /* colori correnti rappresentati dalla palette */
    UINT32 palette_count;
    const float *palette_source_x; /* buffer Python preso in prestito fino a sostituzione/materializzazione */
    const float *palette_source_y; /* renderer copia direttamente nell'upload heap del frame */
    /* Corsia MAX a colori pieni: X[], Y[] (palette_source_x/y) e RGBA8[] sono
       buffer del chiamante letti direttamente dal renderer, una sola copia
       verso l'upload heap. Esclusiva con palette_active. */
    const uint32_t *borrow_rgba8;
    int borrow_active;
    float (*palette_rgba)[4]; /* valori float dinamici per materializzazione */
    uint32_t *palette_rgba8;  /* upload GPU dinamico: RGBA8 UNORM packed */
    UINT32 palette_capacity;
    int render_order_identity; /* 1: render_order[i] == i; salta l'indice GPU */
    int direct_id_map;         /* 1: ID contigui, slot = ID - direct_id_base */
    int64_t direct_id_base;    /* offset dell'ID rispetto allo slot */
    int render_pending;

    PbeNotifyFn notify;
    void *notify_ctx;
    int open;
    volatile LONG attached;   /* 1 solo tra Dx12Init riuscita e Dx12Free */

    /* 2.5D Extruded cubes (lazy: NULL & zero cost when unused) */
    PbeRectExtrude *extrude;
    UINT32 extrude_capacity;
    UINT32 extrude_count;
    int extrude_dirty;

    uint64_t generation;
    uint8_t *blend_mode;
    UINT32 blend_capacity;
    UINT32 blend_nonzero_count;
    uint16_t *clip_id;
    UINT32 clip_capacity;
    UINT32 clip_nonzero_count;
} PbeScene;

#ifdef PBE_RECT_BUILD
#define PBE_SCENE_API
#else
#define PBE_SCENE_API __declspec(dllimport)
#endif

/* ------------------------------------------------------------------------- */
/* Contratto comune ai record dati (RectDataBatch*, TextDataBatch*)           */
/* mask = gruppi da applicare | PBE_DATA_TRUSTED                              */
/*   POSITION: x, y   SIZE: Rect w,h / Text dimensione font   COLOR: r,g,b,a  */
/*   TRUSTED : il chiamante garantisce valori validi (finiti, dimensioni >= 0)*/
/*             e la DLL salta validazione e confronto: percorso piu' diretto. */
/* Un solo flag per tutte le famiglie: nessuna variante "Fast" duplicata.     */
/* ------------------------------------------------------------------------- */
#define PBE_DATA_POSITION 0x01u
#define PBE_DATA_SIZE     0x02u
#define PBE_DATA_COLOR    0x04u
#define PBE_DATA_ALL      0x07u
#define PBE_DATA_TRUSTED  0x80000000u

/* Chiamate usate SOLO da pbe_dx12.dll. */
PBE_SCENE_API PbeScene *PbeSceneOpen(PbeNotifyFn fn, void *ctx);
PBE_SCENE_API void      PbeSceneActivate(void);
PBE_SCENE_API void      PbeSceneClose(void);
PBE_SCENE_API void      PbeRectSetWindow(HWND window);
/* Va chiamata con scene->lock acquisito. */
PBE_SCENE_API void      PbeSceneCompact(PbeScene *s);
/* Corsia MAX: registra tre stream SoA densi, contigui e in ordine identita'. */
PBE_SCENE_API int       RectBorrowRangeXYC(int32_t first_id, UINT32 count,
                                            const float *x, const float *y,
                                            const uint32_t *rgba8);
/* 1 = qualcosa si e' mosso, 0 = nulla, -1 = errore QPC. */
PBE_SCENE_API int       PbeSceneMotionStep(PbeScene *s);
PBE_SCENE_API int       PbeSceneMotionStepDt(PbeScene *s, double dt);

/* ------------------------------------------------------------------------- */
/* Contratto Text: pbe_text.dll (scena dei testi) <-> pbe_dx12.dll (renderer) */
/*                                                                           */
/* Stessa filosofia di PbeScene: la scena e' una struct statica dentro la    */
/* sua DLL, il renderer ne riceve il puntatore UNA volta (PbeTextOpen) e     */
/* legge gli array direttamente sotto lock. pbe_text.dll non conosce D3D12   */
/* e non dipende da pbe_rect.dll ne' da pbe_dx12.dll: nessuna dipendenza     */
/* circolare (dx12 -> rect, dx12 -> text).                                   */
/*                                                                           */
/* Il testo e' disegnato a glifi: ogni glifo e' un'istanza (PbeTextGlyph)    */
/* espressa in unita' em, quindi cambiare posizione, dimensione, colore o    */
/* alpha di un testo modifica UN solo record da 32 byte (PbeTextRecord) e    */
/* mai i suoi glifi. Gli atlas contengono campi di distanza (SDF): una sola  */
/* rasterizzazione per carattere vale per ogni dimensione.                   */
/* ------------------------------------------------------------------------- */
#define PBE_TEXT_RECORD_BYTES 32u
#define PBE_TEXT_GLYPH_BYTES  40u
#define PBE_TEXT_GLYPH_DEAD   0x80000000u  /* bit alto di PbeTextGlyph.slot */

typedef struct PbeTextEffect {
    float outline_width;     /* SDF threshold offset (0..0.45), 0 = disabled */
    uint32_t outline_rgba;   /* packed RGBA8 */
    float shadow_dx;         /* shadow offset X in em (or px scaled at draw) */
    float shadow_dy;         /* shadow offset Y in em */
    uint32_t shadow_rgba;    /* packed RGBA8 */
    float shadow_softness;   /* extra smoothstep softness in SDF units */
    float pad0;
    float pad1;
} PbeTextEffect;
_Static_assert(sizeof(PbeTextEffect) == PBE_TEXT_EFFECT_BYTES,
               "PbeTextEffect deve essere di 32 byte (StructuredBuffer HLSL)");

/* Mirror esatto della struttura HLSL "G" (StructuredBuffer, 40 byte). */
typedef struct PbeTextGlyph {
    uint32_t slot;            /* slot del testo proprietario | GLYPH_DEAD    */
    float ox, oy;             /* angolo alto-sinistro del quad, in em        */
    float gw, gh;             /* dimensione del quad, in em                  */
    uint32_t uv0, uv1;        /* texel atlas: (u0 | v0<<16), (u1 | v1<<16)   */
    uint32_t reserved;
    float pivot_x, pivot_y;   /* centro del testo in em */
} PbeTextGlyph;
/* Il layout deve coincidere con la struct HLSL "G" e con i record GPU. */
_Static_assert(sizeof(PbeTextGlyph) == PBE_TEXT_GLYPH_BYTES,
               "PbeTextGlyph deve essere di 40 byte (StructuredBuffer HLSL)");

typedef struct PbeTextScene {
    CRITICAL_SECTION lock;

    /* Record per-testo (SoA). Indice = slot. Il renderer li impacchetta in
       PBE_TEXT_RECORD_BYTES: {x, y, size, 0, r, g, b, a}. */
    UINT32 used;              /* slot usati (high-water mark)                */
    UINT32 count;             /* testi vivi                                  */
    UINT32 *render_order;
    UINT32 render_used, render_count, render_capacity;
    float *x, *y, *size, *rotation;
    int32_t *z_index;
    uint32_t *glyph_first, *glyph_count;
    uint8_t *live;
    int32_t *order_pos;
    float *material; /* 0/1 in the existing fourth GPU record float */
    float *r, *g, *b, *a;
    uint64_t *dirty_bits;     /* un bit per slot modificato                  */
    UINT32 dirty_words;
    UINT32 dirty_count;
    UINT32 z_nonzero_count;
    int record_full_dirty;

    /* Pool dei glifi: ogni testo ne possiede un intervallo contiguo. */
    PbeTextGlyph *glyphs;
    UINT32 glyph_used;        /* istanze da disegnare (include i morti)      */
    UINT32 glyph_capacity;
    UINT32 glyph_dirty_lo;    /* intervallo [lo, hi) da ricaricare           */
    UINT32 glyph_dirty_hi;
    int glyph_full_dirty;

    /* Atlas SDF a 8 bit (CPU). Cresce per raddoppio; la GPU confronta
       atlas_w/atlas_h con la propria texture e la ricrea se differiscono. */
    uint8_t *atlas;
    UINT32 atlas_w, atlas_h;
    UINT32 atlas_dirty_y0;    /* fascia di righe [y0, y1) da ricaricare      */
    UINT32 atlas_dirty_y1;
    int atlas_full_dirty;

    /* Animazioni: solo gli slot con un'animazione attiva sono nella lista. */
    UINT32 moving_count;
    LARGE_INTEGER qpc_frequency;
    LARGE_INTEGER motion_last_counter;

    PbeNotifyFn notify;
    void *notify_ctx;
    int open;
    volatile LONG attached;   /* 1 solo tra Dx12Init riuscita e Dx12Free */
    PbeExtrude *extrude;
    UINT32 extrude_capacity;
    UINT32 extrude_count;
    int extrude_dirty;

    uint64_t generation;
    uint8_t *blend_mode;
    UINT32 blend_capacity;
    UINT32 blend_nonzero_count;
    uint16_t *clip_id;
    UINT32 clip_capacity;
    UINT32 clip_nonzero_count;
    PbeTextEffect *effects;
    UINT32 effect_capacity;
    UINT32 effect_count;
    int effect_dirty;
} PbeTextScene;

#ifdef PBE_TEXT_BUILD
#define PBE_TEXT_API
#else
#define PBE_TEXT_API __declspec(dllimport)
#endif

/* Chiamate usate SOLO da pbe_dx12.dll. */
PBE_TEXT_API PbeTextScene *PbeTextOpen(PbeNotifyFn fn, void *ctx);
PBE_TEXT_API void          PbeTextActivate(void);
PBE_TEXT_API void          PbeTextClose(void);
/* Va chiamata con text->lock acquisito: compatta il pool dei glifi. */
PBE_TEXT_API void          PbeTextCompact(PbeTextScene *t);
/* 1 = qualcosa e' cambiato, 0 = nulla, -1 = errore QPC. */
PBE_TEXT_API int           PbeTextMotionStep(PbeTextScene *t);
PBE_TEXT_API int           PbeTextMotionStepDt(PbeTextScene *t, double dt);
/* Collisioni Text: finestra per i bordi e controllo prima di ogni frame. */
PBE_TEXT_API void          PbeTextSetWindow(HWND window);
PBE_TEXT_API void          PbeTextColliderStep(void);

/* ------------------------------------------------------------------------- */
/* Contratto Sprite: pbe_sprite.dll <-> pbe_dx12.dll (renderer)              */
/*                                                                           */
/* Stessa filosofia di PbeScene e PbeTextScene: scena statica dentro         */
/* pbe_sprite.dll, renderer legge gli array SoA sotto lock senza dipendenze  */
/* circolari ne' import incrociati tra Rect, Text e Sprite.                  */
/* Ogni istanza GPU occupa 40 byte (PbeSpriteGpu); le texture PNG/JPG sono   */
/* decodificate in RGBA8 premoltiplicato con catena mipmap in C (WIC).       */
/* ------------------------------------------------------------------------- */
#define PBE_SPRITE_RECORD_BYTES 40u
#define PBE_SPRITE_AUTO_SIZE    (-1.0f)
#define PBE_SPRITE_NORMAL_NONE  UINT32_MAX
#define PBE_SPRITE_FLIP_X       0x01u
#define PBE_SPRITE_FLIP_Y       0x02u
#define PBE_SPRITE_NEAREST      0x04u
#define PBE_SPRITE_DEAD         0x80000000u

typedef struct PbeSpriteGpu {
    float x, y, w, h;
    uint32_t rgba;       /* tint + alpha RGBA8 packed (R nel byte basso) */
    uint32_t tex_flags;  /* bits 0..23: tex_id; 24..30: flags; 31: DEAD  */
    uint32_t uv0;        /* UNORM16: u0 | (v0 << 16)                     */
    uint32_t uv1;        /* UNORM16: u1 | (v1 << 16)                     */
    float rotation;      /* radians clockwise around the quad center      */
    uint32_t normal_tex_id; /* UINT32_MAX = normale piatta                 */
} PbeSpriteGpu;
_Static_assert(sizeof(PbeSpriteGpu) == PBE_SPRITE_RECORD_BYTES,
               "PbeSpriteGpu deve essere di 40 byte");

typedef struct PbeSpriteTexCpu {
    uint8_t *pixels;     /* premultiplied RGBA8 mip chain; liberato dopo upload GPU */
    uint8_t *alpha;      /* alpha originale level 0; mantenuto per sagome d'ombra */
    UINT32 width;
    UINT32 height;
    UINT32 mip_levels;
    UINT32 total_bytes;
    UINT32 gen;
    uint8_t has_alpha;
    uint8_t live;
    uint8_t gpu_dirty;
    uint8_t is_normal_map;
} PbeSpriteTexCpu;

typedef struct PbeSpriteScene {
    CRITICAL_SECTION lock;

    UINT32 used;
    UINT32 count;
    float *x, *y, *w, *h, *rotation;
    int32_t *z_index;
    float *r, *g, *b, *a;
    uint32_t *rgba8;
    uint32_t *tex_id;
    uint32_t *normal_tex_id;
    uint32_t *flags;
    uint32_t *uv0, *uv1;
    int32_t *order_pos;
    uint64_t *dirty_bits;
    uint64_t *dirty_summary;
    UINT32 dirty_words;
    UINT32 dirty_summary_words;
    UINT32 dirty_count;
    UINT32 z_nonzero_count;

    UINT32 *render_order;
    UINT32 render_used;
    UINT32 render_count;
    int render_order_identity;
    int order_full_dirty;
    int instance_full_dirty;
    int rgba8_valid;

    /* Corsia MAX borrow (X[], Y[], RGBA8[] del chiamante letti dal renderer). */
    int borrow_active;
    const float *borrow_x;
    const float *borrow_y;
    const uint32_t *borrow_rgba8;

    PbeSpriteTexCpu *textures;
    UINT32 tex_count;
    UINT32 tex_capacity;
    int tex_dirty;
    int render_pending;

    UINT32 moving_count;
    LARGE_INTEGER qpc_frequency;
    LARGE_INTEGER motion_last_counter;

    PbeNotifyFn notify;
    void *notify_ctx;
    int open;
    volatile LONG attached;
    PbeExtrude *extrude;
    UINT32 extrude_capacity;
    UINT32 extrude_count;
    int extrude_dirty;

    uint64_t generation;
    uint8_t *blend_mode;
    UINT32 blend_capacity;
    UINT32 blend_nonzero_count;
    uint16_t *clip_id;
    UINT32 clip_capacity;
    UINT32 clip_nonzero_count;
} PbeSpriteScene;

#ifdef PBE_SPRITE_BUILD
#define PBE_SPRITE_API
#else
#define PBE_SPRITE_API __declspec(dllimport)
#endif

/* Chiamate usate SOLO da pbe_dx12.dll. */
PBE_SPRITE_API PbeSpriteScene *PbeSpriteOpen(PbeNotifyFn fn, void *ctx);
PBE_SPRITE_API void            PbeSpriteActivate(void);
PBE_SPRITE_API void            PbeSpriteClose(void);
/* Va chiamata con sprite->lock acquisito. */
PBE_SPRITE_API void            PbeSpriteCompact(PbeSpriteScene *s);
/* Va chiamata con sprite->lock acquisito dopo la copia nell'upload heap. */
PBE_SPRITE_API void            PbeSpriteTexUploaded(PbeSpriteScene *s, UINT32 tex_id);
PBE_SPRITE_API void            PbeSpriteMarkAllTexturesDirty(void);
PBE_SPRITE_API int             PbeSpriteUpdateTextureRGBA(int32_t tex_id, const uint8_t *rgba,
                                                          UINT32 w, UINT32 h, UINT32 stride);
/* 1 = qualcosa e' cambiato, 0 = nulla, -1 = errore QPC. */
PBE_SPRITE_API int             PbeSpriteMotionStep(PbeSpriteScene *s);
PBE_SPRITE_API int             PbeSpriteMotionStepDt(PbeSpriteScene *s, double dt);
/* Collisioni Sprite/GIF: finestra per i bordi e controllo prima di ogni frame. */
PBE_SPRITE_API void            PbeSpriteSetWindow(HWND window);
PBE_SPRITE_API void            PbeSpriteColliderStep(void);

typedef struct PbeRectShape {
    float x, y, w, h;
    float rotation;
    float corner_radius;
    float border_width;
    float alpha;
    float border_alpha;
    uint32_t border_flags;
    uint8_t state; /* bit 0 = exists, bit 1 = visible */
    uint8_t pad[3];
} PbeRectShape;

typedef struct PbeTilemapGpuEntry {
    int32_t id;
    uint32_t tex_id;
    float origin_x, origin_y;
    float tile_w, tile_h;
    uint32_t cols, rows;
    uint32_t atlas_cols, atlas_rows;
    const int32_t *tiles;
    int32_t z_index;
    uint32_t flags;
    uint8_t blend_mode;
    uint8_t visible;
    uint16_t clip_id;
} PbeTilemapGpuEntry;

PBE_SPRITE_API int PbeSpriteBuildVisibleTilemaps(float view_l, float view_t,
                                                 float view_r, float view_b,
                                                 uint32_t *out_count,
                                                 PbeSpriteGpu *dst, uint32_t cap,
                                                 int32_t *out_z,
                                                 uint8_t *out_blend,
                                                 uint16_t *out_clip);

PBE_SPRITE_API int PbeSpriteTilemapCount(void);
PBE_SPRITE_API UINT32 PbeSpriteTilemapCollect(PbeTilemapGpuEntry *out, UINT32 cap);

/* Batch adapters used by pbe_world.dll; state bit 0 = exists, bit 1 = visible. */
PBE_SCENE_API int PbeRectSnapshotBatch(const int32_t *ids, UINT32 count,
                                       float *xywh, uint8_t *state);
PBE_TEXT_API int PbeTextSnapshotBatch(const int32_t *ids, UINT32 count,
                                      float *xywh, uint8_t *state);
PBE_SPRITE_API int PbeSpriteSnapshotBatch(const int32_t *ids, UINT32 count,
                                          float *xywh, uint8_t *state);
PBE_SCENE_API int PbeRectSnapshotAll(int32_t *ids, float *xywh, float *rot,
                                     uint8_t *state, UINT32 cap, UINT32 *out_total);
PBE_TEXT_API int PbeTextSnapshotAll(int32_t *ids, float *xywh, float *rot,
                                    uint8_t *state, UINT32 cap, UINT32 *out_total);
PBE_SPRITE_API int PbeSpriteSnapshotAll(int32_t *ids, float *xywh, float *rot,
                                        uint8_t *state, UINT32 cap, UINT32 *out_total);
PBE_SPRITE_API int PbeSpriteSnapshotRotationBatch(const int32_t *ids, UINT32 count,
                                                  float *rotation);
PBE_SCENE_API int PbeRectSnapshotRotationBatch(const int32_t *ids, UINT32 count,
                                               float *rotation);
PBE_SCENE_API int PbeRectSnapshotShape(int32_t id, PbeRectShape *out);
PBE_TEXT_API int PbeTextSnapshotRotationBatch(const int32_t *ids, UINT32 count,
                                              float *rotation);
PBE_TEXT_API int PbeTextAlphaHit(int32_t id, float x, float y, UINT32 threshold);
PBE_TEXT_API int PbeTextIntersectsTriangles(int32_t id, UINT32 threshold,
                                            const float *tri_xy, UINT32 tri_count);
PBE_SPRITE_API int PbeSpriteIntersectsTriangles(int32_t id, UINT32 threshold,
                                                const float *tri_xy, UINT32 tri_count);
/* Copia i contorni alpha in coordinate locali 0..1, rispettando crop e flip.
   Restituisce 1 se i buffer sono piccoli e scrive i conteggi richiesti. */
PBE_SPRITE_API int PbeSpriteAlphaOutlineCopy(int32_t id, UINT32 threshold,
                                             float *xy, UINT32 xy_capacity,
                                             UINT32 *contour_counts, UINT32 contour_capacity,
                                             UINT32 *vertex_count, UINT32 *contour_count);

PBE_SCENE_API int RectDataBatch(const int32_t *ids, UINT32 count,
                                UINT32 mask, const float *data);
PBE_SCENE_API int RectStopBatch(const int32_t *ids, UINT32 count, UINT32 mask);
PBE_SCENE_API int RectPathStopBatch(const int32_t *ids, UINT32 count);
PBE_TEXT_API int TextDataBatch(const int32_t *ids, UINT32 count,
                               UINT32 mask, const float *data);
PBE_TEXT_API int TextStopBatch(const int32_t *ids, UINT32 count, UINT32 mask);
PBE_TEXT_API int TextPathStopBatch(const int32_t *ids, UINT32 count);
PBE_SPRITE_API int SpriteDataBatch(const int32_t *ids, UINT32 count,
                                   UINT32 mask, const float *data);
PBE_SPRITE_API int SpriteStopBatch(const int32_t *ids, UINT32 count, UINT32 mask);
PBE_SPRITE_API int SpritePathStopBatch(const int32_t *ids, UINT32 count);

/* ------------------------------------------------------------------------- */
/* Contratto Line: pbe_line.dll <-> pbe_dx12.dll                             */
/* Geometria nativa (stroke tessellato), ID indipendenti dagli Sprite.       */
/* ------------------------------------------------------------------------- */
#define PBE_LINE_VERTEX_BYTES      24u
#define PBE_LINE_CAP_BUTT          0u
#define PBE_LINE_CAP_ROUND         1u
#define PBE_LINE_CAP_SQUARE        2u
#define PBE_LINE_JOIN_MITER        0u
#define PBE_LINE_JOIN_ROUND        1u
#define PBE_LINE_JOIN_BEVEL        2u
#define PBE_LINE_SEG_MOVE          0u
#define PBE_LINE_SEG_LINE          1u
#define PBE_LINE_SEG_QUAD          2u
#define PBE_LINE_SEG_CUBIC         3u
#define PBE_LINE_SEG_CLOSE         4u
#define PBE_LINE_FLAG_UNLIT        0x01u
#define PBE_LINE_FLAG_HUD          0x02u
#define PBE_LINE_DEFAULT_TOLERANCE 0.25f
#define PBE_LINE_HIT_TOLERANCE     1.0e-3f
#define PBE_LINE_MAX_VERTICES      (4u * 1024u * 1024u)
#define PBE_LINE_MAX_POLY_POINTS   (1u << 20)

typedef struct PbeLineGpuVertex {
    float x, y;     /* pixel mondo dopo trasformazione */
    float cov;      /* copertura antialiasata: 1.0 interno, 0.0 bordo esterno AA */
    uint32_t rgba;  /* colore straight RGBA8 packed */
    uint32_t flags; /* bit 0: UNLIT */
    uint32_t pad;
} PbeLineGpuVertex;
_Static_assert(sizeof(PbeLineGpuVertex) == PBE_LINE_VERTEX_BYTES,
               "PbeLineGpuVertex deve essere di 24 byte");

typedef struct PbeLineScene {
    CRITICAL_SECTION lock;
    UINT32 used;
    UINT32 count;
    float *x, *y, *w, *h, *rotation;
    int32_t *z_index;
    float *r, *g, *b, *a;
    uint32_t *rgba8;
    uint8_t *material;
    uint8_t *live;
    int32_t *order_pos;
    UINT32 *render_order;
    UINT32 render_used, render_count, render_capacity;
    PbeLineGpuVertex *vertices;
    UINT32 vertex_used;
    UINT32 vertex_capacity;
    UINT32 vertex_dirty_lo;
    UINT32 vertex_dirty_hi;
    uint32_t *vtx_first, *vtx_count;
    int vertex_full_dirty;
    int render_pending;
    UINT32 z_nonzero_count;
    UINT32 moving_count;
    LARGE_INTEGER qpc_frequency;
    LARGE_INTEGER motion_last_counter;
    PbeNotifyFn notify;
    void *notify_ctx;
    int open;
    volatile LONG attached;
    PbeExtrude *extrude;
    UINT32 extrude_capacity;
    UINT32 extrude_count;
    int extrude_dirty;

    uint64_t generation;
    uint8_t *blend_mode;
    UINT32 blend_capacity;
    UINT32 blend_nonzero_count;
    uint16_t *clip_id;
    UINT32 clip_capacity;
    UINT32 clip_nonzero_count;
} PbeLineScene;

#ifdef PBE_LINE_BUILD
#define PBE_LINE_API
#else
#define PBE_LINE_API __declspec(dllimport)
#endif

PBE_LINE_API PbeLineScene *PbeLineOpen(PbeNotifyFn fn, void *ctx);
PBE_LINE_API void          PbeLineActivate(void);
PBE_LINE_API void          PbeLineClose(void);
PBE_LINE_API void          PbeLineCompact(PbeLineScene *s);
PBE_LINE_API int           PbeLineMotionStep(PbeLineScene *s);
PBE_LINE_API int           PbeLineMotionStepDt(PbeLineScene *s, double dt);
PBE_LINE_API void          PbeLineSetWindow(HWND window);
PBE_LINE_API void          PbeLineColliderStep(void);
PBE_LINE_API uint64_t      PbeLineGetGeneration(int32_t id);
PBE_LINE_API int PbeLineSnapshotBatch(const int32_t *ids, UINT32 count,
                                      float *xywh, uint8_t *state);
PBE_LINE_API int PbeLineSnapshotAll(int32_t *ids, float *xywh, float *rot,
                                    uint8_t *state, UINT32 cap, UINT32 *out_total);
PBE_LINE_API int PbeLineSnapshotRotationBatch(const int32_t *ids, UINT32 count,
                                              float *rotation);
PBE_LINE_API int PbeLineOutlineCopy(int32_t id, UINT32 threshold, float *xy,
                                    UINT32 xy_capacity, UINT32 *contour_counts,
                                    UINT32 contour_capacity, UINT32 *vertex_count,
                                    UINT32 *contour_count);
PBE_LINE_API int LineDataBatch(const int32_t *ids, UINT32 count,
                               UINT32 mask, const float *data);
PBE_LINE_API int LineDataBatchRange(int32_t first_id, UINT32 count,
                                    UINT32 mask, const float *data);
PBE_LINE_API int LineDataBatchRangeSoA(int32_t first_id, UINT32 count,
                                       UINT32 mask, const float *xy, UINT32 nxy,
                                       const float *wh, UINT32 nwh,
                                       const float *colors, UINT32 ncolors);
PBE_LINE_API int LineStopBatch(const int32_t *ids, UINT32 count, UINT32 mask);
PBE_LINE_API int LinePathStopBatch(const int32_t *ids, UINT32 count);

static inline int CheckedMulSize(size_t a, size_t b, size_t *out)
{
    if (a && b > SIZE_MAX / a) return 0;
    *out = a * b;
    return 1;
}

static inline int CheckedAddSize(size_t a, size_t b, size_t *out)
{
    if (b > SIZE_MAX - a) return 0;
    *out = a + b;
    return 1;
}

static inline size_t AlignSize(size_t value, size_t alignment)
{
    size_t mask = alignment - 1u;
    if (value > SIZE_MAX - mask) return 0;
    return (value + mask) & ~mask;
}

static inline UINT32 NextPowerOfTwo(UINT32 value)
{
    /* Gli indici degli slot e di RenderOrder sono conservati anche in int32_t. */
    if (value > UINT32_C(0x40000000)) return 0;
    if (value <= MIN_CAPACITY) return MIN_CAPACITY;
    value--;
    value |= value >> 1;
    value |= value >> 2;
    value |= value >> 4;
    value |= value >> 8;
    value |= value >> 16;
    if (value == UINT32_MAX) return 0;
    return value + 1u;
}

#endif /* PBE_SCENE_H */

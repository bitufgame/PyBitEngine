#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0A00 /* API Win32 di Windows 10+; fallback runtime per timer standard */
#endif
#define WIN32_LEAN_AND_MEAN
#define COBJMACROS
#define WIDL_C_INLINE_WRAPPERS
#include <windows.h>
#include <d3d12.h>
#include <dxgi1_6.h>
#include <d3dcompiler.h>
#include <dwmapi.h>
#include <commctrl.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <limits.h>
#include <float.h>
#include <math.h>
#include <immintrin.h>
#include "pbe_scene.h"
#include "pbe_world.h"
#include "pbe_media.h"
#include "pbe_particle.h"
#include "pbe_vignette.inc"
#include "pbe_light.inc"
#include "pbe_mem.inc"

static const GUID PBE_IID_IDXGIAdapter3 = {
    0x645967A4u, 0x1392u, 0x4310u,
    {0xA7u, 0x98u, 0x80u, 0x53u, 0xCEu, 0x3Eu, 0x93u, 0xFDu}
};

/* pbe_pack.dll: generatori senza allocazioni, richiamati qui dentro per
   mantenere un solo passaggio Python->DLL nel percorso MAX per-frame. */
__declspec(dllimport) int PackOffsetXY(float *out_x, float *out_y,
    const float *base_x, const float *base_y, uint32_t count,
    float offset_x, float offset_y);
__declspec(dllimport) int PackTileDirect(void *out, uint32_t count,
    const void *src, uint32_t nsrc, uint32_t elem_size);


/* Tre backbuffer in linea con i tre allocator/upload frame: il benchmark
   puo' mantenere tre present in volo senza riutilizzare il backbuffer dopo 2. */
#ifndef FENCE_SPIN_US
#define FENCE_SPIN_US 600   /* durata massima dell'attesa attiva sul fence */
#endif
#define BACKBUFFER_COUNT 3u
#define FRAME_COUNT      3u
#define RECT_RGBA8_BYTES 20u
#define RECT_RGBA32_BYTES 32u
#define RECT_XY_RGBA8_BYTES 12u
#define PBE_RECT_GPU_RGBA8 0u
#define PBE_RECT_GPU_RGBA32 1u
#define PBE_RECT_GPU_XY_RGBA8 2u
#define PBE_RECT_GPU_XY_RGBA8_SOA 3u
#define PROCEDURAL_PALETTE_MAX 32u
#define RENDER_MESSAGE   (WM_APP + 0x37u)
#define ROOT_PARAMS      5u
#define TEXT_ROOT_PARAMS 5u
#define SPRITE_TIER2_SLOTS 16384u
#define MOTION_TIMER_ID  0x5042u /* ID fisso: SetTimer con hWnd richiede un ID diverso da 0 */
#define MOTION_TICK_MS   16u /* timer di fallback durante i loop modali */
#define FPS_SPIN_TAIL_US 100u /* rifinitura finale del frame pacing con QPC */
#ifndef CREATE_WAITABLE_TIMER_HIGH_RESOLUTION
#define CREATE_WAITABLE_TIMER_HIGH_RESOLUTION 0x00000002
#endif

typedef struct FrameResources {
    ID3D12CommandAllocator *allocator;
    ID3D12GraphicsCommandList *list;
    ID3D12Resource *upload;
    uint8_t *mapped;
    UINT64 fence_value;
    /* Upload dei testi: record + glifi (capacita' GPU) in text_upload, bande
       d'atlas in atlas_upload (cresce a richiesta). Separati da quelli Rect. */
    ID3D12Resource *text_upload;
    uint8_t *text_mapped;
    ID3D12Resource *atlas_upload;
    uint8_t *atlas_mapped;
    UINT64 atlas_upload_bytes;
    /* Upload delle sprite: istanze in sprite_upload, texture in sprite_tex_upload. */
    ID3D12Resource *sprite_upload;
    uint8_t *sprite_mapped;
    ID3D12Resource *sprite_tex_upload;
    uint8_t *sprite_tex_mapped;
    UINT64 sprite_tex_upload_bytes;
    /* Point Light: luci visibili del frame (32 B ciascuna), riscritte solo
       quando cambia la versione dell'archivio o la dimensione del viewport. */
    ID3D12Resource *light_upload;
    uint8_t *light_mapped;
    UINT32 light_capacity;
    UINT32 light_count;
    UINT64 light_version;
    UINT light_w, light_h;
    ID3D12Resource *shadow_upload;
    uint8_t *shadow_mapped;
    UINT32 shadow_capacity;
    ID3D12Resource *shadow_contour_upload;
    uint8_t *shadow_contour_mapped;
    UINT32 shadow_contour_capacity;
    ID3D12Resource *shadow_vertex_upload;
    uint8_t *shadow_vertex_mapped;
    UINT32 shadow_vertex_capacity;
    ID3D12Resource *reflection_upload;
    uint8_t *reflection_mapped;
    UINT32 reflection_capacity;
    ID3D12Resource *line_upload;
    uint8_t *line_mapped;
    UINT32 line_upload_capacity;
    ID3D12Resource *extrude_upload;
    uint8_t *extrude_mapped;
    UINT32 extrude_upload_capacity;
    ID3D12Resource *text_extrude_upload;
    uint8_t *text_extrude_mapped;
    UINT32 text_extrude_upload_capacity;
    ID3D12Resource *sprite_extrude_upload;
    uint8_t *sprite_extrude_mapped;
    UINT32 sprite_extrude_upload_capacity;
    ID3D12Resource *text_effect_upload;
    uint8_t *text_effect_mapped;
    UINT32 text_effect_upload_capacity;
    ID3D12Resource *particle_upload;
    uint8_t *particle_mapped;
    UINT32 particle_upload_capacity;
    ID3D12Resource *tilemap_upload;
    uint8_t *tilemap_mapped;
    UINT32 tilemap_upload_capacity;
    UINT64 light_cam_version;
} FrameResources;

typedef struct PbeTrackedBounds {
    int32_t target_id;
    UINT32 target_kind;
    uint64_t target_gen;
    int attached;
    int visible;
    float x, y, w, h, rotation;
    float corner_radius;
} PbeTrackedBounds;

typedef struct PbeShadowBox {
    int32_t id;
    PbeTrackedBounds bounds;
    UINT32 vertex_count;
    UINT32 contour_count;
    int vertices_normalized;
    int alpha_attached;
    UINT32 alpha_threshold;
    float *vertices;
    UINT32 *contour_counts;
} PbeShadowBox;

typedef struct PbeReflectionSurface {
    int32_t id;
    PbeTrackedBounds bounds;
    int oriented;
    int panel_attached;
    float p0[2], p1[2], depth;
    float local_p0[2], local_p1[2];
    float opacity, fade, blur;
    float tint[3];
} PbeReflectionSurface;

typedef struct PbeShadowGpu {
    float box[4];
    UINT32 contour_start;
    UINT32 contour_count;
    UINT32 vertex_start;
    UINT32 pad;
} PbeShadowGpu;

typedef struct PbeShadowContourGpu {
    UINT32 vertex_start;
    UINT32 vertex_count;
    UINT32 pad[2];
} PbeShadowContourGpu;

typedef struct PbeShadowVertexGpu { float xy[2]; } PbeShadowVertexGpu;

typedef struct PbeReflectionGpu {
    float box[4];
    float plane[4];
    float params[4];
    float tint[4];
} PbeReflectionGpu;

_Static_assert(sizeof(PbeShadowGpu) == 32u, "shadow structured-buffer layout");
_Static_assert(sizeof(PbeShadowContourGpu) == 16u, "shadow contour layout");
_Static_assert(sizeof(PbeShadowVertexGpu) == 8u, "shadow vertex layout");
_Static_assert(sizeof(PbeReflectionGpu) == 64u, "reflection structured-buffer layout");

typedef struct SpriteDrawRun {
    UINT32 tex_id;
    UINT32 normal_tex_id;
    UINT32 start;
    UINT32 count;
} SpriteDrawRun;

typedef struct LineDrawRun {
    UINT32 start;
    UINT32 count;
    UINT32 slot;
} LineDrawRun;

enum {
    PBE_Z_RECT = 0u, PBE_Z_SPRITE = 1u, PBE_Z_LINE = 2u, PBE_Z_TEXT = 3u,
    PBE_Z_PARTICLE = 4u, PBE_Z_TILEMAP = 5u, PBE_Z_TYPE_COUNT = 6u
};
typedef struct PbeZDrawItem {
    int32_t z;
    float sort_y;
    UINT32 type;
    UINT32 start;
    UINT32 count;
    UINT32 slot;
    UINT64 order;
    uint8_t blend_mode;
    uint16_t clip_id;
} PbeZDrawItem;

typedef struct PbeParallaxBand {
    int32_t z_min, z_max;
    float fx, fy;
} PbeParallaxBand;

typedef struct PbeYSortEntry {
    int32_t z;
    float sort_y;
    UINT32 slot;
    UINT32 order;
} PbeYSortEntry;

typedef struct DX {
    HWND win;
    DWORD window_thread;
    WNDPROC original_wndproc;
    int wndproc_subclassed;

    ID3D12Device *device;
    IDXGIAdapter3 *adapter3;
    UINT32 resource_binding_tier;
    ID3D12CommandQueue *queue;
    IDXGISwapChain3 *swapchain;
    ID3D12DescriptorHeap *rtv_heap;
    ID3D12Resource *backbuffers[BACKBUFFER_COUNT];
    ID3D12Fence *fence;
    ID3D12QueryHeap *profile_query;
    ID3D12Resource *profile_readback;
    /* Screenshot diretto del backbuffer (readback GPU, nessun DWM nel mezzo). */
    ID3D12Resource *shot_buffer;
    UINT64 shot_bytes;
    UINT shot_pitch;
    int shot_request;
    int swap_scaling_none;
    UINT64 profile_frequency;
    UINT64 profile_gpu_ns;
    UINT32 profile_last_frame;
    int profile_has_result;
    UINT64 profile_qpc_frequency;
    UINT64 profile_wait_ns;
    UINT64 profile_pack_ns;
    UINT64 profile_scene_ns;
    UINT64 profile_present_ns;
    /* MAX diagnostics: splitte le fasi che prima finivano tutte in update/draw. */
    UINT64 profile_capacity_ns;
    UINT64 profile_acquire_wait_ns;
    UINT64 profile_xy_ns;
    UINT64 profile_color_ns;
    UINT64 profile_borrow_ns;
    UINT64 profile_prepare_ns;
    UINT64 profile_text_ns;
    UINT64 profile_record_ns;
    UINT64 profile_submit_ns;
    UINT64 profile_signal_ns;
    UINT64 profile_sprite_ns;
    int profile_enabled;
    int world_step_done;
    ID3D12RootSignature *root_signature;
    ID3D12PipelineState *pipeline;
    ID3D12PipelineState *pipeline_mrt;
    ID3D12PipelineState *pipeline_blend[2];
    ID3D12PipelineState *pipeline_blend_mrt[2];
    ID3D12RootSignature *fast_root_signature;
    ID3D12PipelineState *fast_pipeline;
    ID3D12PipelineState *fast_pipeline_mrt;
    ID3D12PipelineState *fast_pipeline_blend[2];
    ID3D12PipelineState *fast_pipeline_blend_mrt[2];
    ID3D12PipelineState *fast_pipeline_opaque;
    ID3D12PipelineState *fast_pipeline_opaque_mrt;
    ID3D12RootSignature *palette_root_signature;
    ID3D12PipelineState *palette_pipeline;
    ID3D12PipelineState *palette_pipeline_mrt;
    ID3D12PipelineState *palette_pipeline_opaque;
    ID3D12PipelineState *palette_pipeline_opaque_mrt;
    ID3D12RootSignature *procedural_root_signature;
    ID3D12PipelineState *procedural_pipeline;
    ID3D12PipelineState *procedural_pipeline_mrt;
    ID3D12PipelineState *procedural_pipeline_opaque;
    ID3D12PipelineState *procedural_pipeline_opaque_mrt;
    UINT32 *procedural_palette;
    UINT32 procedural_palette_cap;
    ID3D12Resource *procedural_palette_buf;
    uint8_t *procedural_palette_mapped;
    UINT32 procedural_palette_gpu_cap;
    UINT32 procedural_count;
    UINT32 procedural_cols;
    UINT32 procedural_palette_count;
    float procedural_origin[2];
    float procedural_size[2];
    float procedural_offset[2];
    int procedural_grid_enabled;
    int procedural_draw_active;
    ID3D12RootSignature *vignette_root;
    ID3D12PipelineState *vignette_pipeline;
    int vignette_enabled; /* calloc: off, no shader compilation or draw */
    float vignette_intensity, vignette_radius, vignette_softness;
    float vignette_color[3];
    /* Illuminazione 2D: scena in un target intermedio, luci HDR accumulate
       in un secondo target, composizione finale sul backbuffer. Tutto lazy:
       spenta (default calloc) non crea risorse e non aggiunge passaggi. */
    int lighting_enabled;
    float ambient_color[3], ambient_intensity;
    PbeLightStore lights;
    ID3D12RootSignature *light_root;
    ID3D12PipelineState *light_pipeline;
    ID3D12RootSignature *light_comp_root;
    ID3D12PipelineState *light_comp_pipeline;
    ID3D12DescriptorHeap *light_rtv_heap;   /* scena, UNLIT, normale opzionale, luce */
    ID3D12DescriptorHeap *light_srv_heap;   /* scena, luce, UNLIT, bloom, normale opzionale */
    ID3D12Resource *light_unlit_rt; /* RGBA8 visible UNLIT contribution */
    ID3D12Resource *light_normal_rt; /* normal map target, creato solo se usato */
    ID3D12Resource *light_scene_rt;         /* R8G8B8A8_UNORM, come il backbuffer */
    ID3D12Resource *light_accum_rt;         /* R16G16B16A16_FLOAT: intensita' illimitate */
    UINT light_target_w, light_target_h;
    DXGI_FORMAT light_normal_format;
    /* HDR Bloom + Tone Mapping (lazy GPU targets & pipelines, zero cost when OFF). */
    uint32_t tonemap_mode;
    float tonemap_exposure;
    int bloom_enabled;
    float bloom_threshold, bloom_intensity, bloom_radius, bloom_soft_knee;
    ID3D12RootSignature *bloom_prefilter_root;
    ID3D12RootSignature *bloom_step_root;
    ID3D12PipelineState *bloom_prefilter_pso;
    ID3D12PipelineState *bloom_down_pso;
    ID3D12PipelineState *bloom_up_pso;
    ID3D12DescriptorHeap *bloom_rtv_heap;
    ID3D12DescriptorHeap *bloom_srv_heap;
    ID3D12Resource *bloom_mips[4];
    UINT bloom_w[4], bloom_h[4];
    UINT bloom_target_w, bloom_target_h;
    int shadows_enabled;
    float shadow_softness;
    PbeShadowBox *shadow_boxes;
    UINT32 shadow_count, shadow_capacity;
    PbeReflectionSurface *reflection_surfaces;
    UINT32 reflection_count, reflection_capacity;
    PbeTrackedBounds **tracked_bounds;
    int32_t *snapshot_ids;
    UINT32 *snapshot_indices;
    float *snapshot_xywh;
    uint8_t *snapshot_state;
    float *snapshot_rotation;
    UINT32 snapshot_capacity;
    float *alpha_outline_xy;
    UINT32 alpha_outline_vertex_capacity;
    UINT32 *alpha_outline_contours;
    UINT32 alpha_outline_contour_capacity;
    int reflection_enabled;
    float reflection_y, reflection_opacity, reflection_fade, reflection_blur;
    float reflection_tint[3];
    int opaque_mode; /* solo per scene completamente opache; blending normale resta predefinito */
    UINT32 rect_format;
    UINT32 rect_bytes;
    float uniform_rect_size[2]; /* usato dal layout XY_RGBA8 da 12 byte */
    uint64_t uniform_size_version;
    int uniform_size_valid;
    HANDLE fence_event;

    ID3D12Resource *instance_buffer;
    ID3D12Resource *order_buffer;
    UINT32 gpu_instance_capacity;
    UINT32 gpu_order_capacity;
    int instance_default_synced; /* il buffer DEFAULT riflette la scena CPU */
    int instance_layout_planar;  /* layout corrente: X[], Y[], RGBA8[] */
    int instance_layout_valid;
    D3D12_RESOURCE_STATES instance_state;
    D3D12_RESOURCE_STATES order_state;


    FrameResources frames[FRAME_COUNT];
    UINT32 frame_index;
    UINT64 next_fence;
    UINT64 backbuffer_fence[BACKBUFFER_COUNT];
    /* MAX: buffer upload del frame acquisito dal chiamante. Il puntatore resta
       stabile fino al Draw e il frame viene riutilizzato solo dopo il fence. */
    int upload_acquired;
    UINT32 upload_frame_index;
    UINT32 upload_capacity;
    UINT32 upload_count;

    SIZE_T rtv_start;
    UINT rtv_stride;
    UINT swap_flags;
    UINT present_flags;
    UINT max_frame_latency;
    int vsync_enabled;
    int tearing_supported;
    int present_paced;   /* disegna ogni frame, presenta solo a vblank (no tearing, no cap sul draw) */
    UINT width, height;
    float viewport_size[2];
    D3D12_VIEWPORT viewport;
    D3D12_RECT scissor;
    float clear_color[4];

    /* Scena dei rettangoli: vive in pbe_rect.dll, qui solo il puntatore. */
    PbeScene *sc;
    /* Scena dei testi: vive in pbe_text.dll. Stesso device/swap chain/queue. */
    PbeTextScene *tx;
    ID3D12RootSignature *text_root;
    ID3D12PipelineState *text_pipeline;
    ID3D12PipelineState *text_pipeline_mrt;
    ID3D12PipelineState *text_pipeline_blend[2];
    ID3D12PipelineState *text_pipeline_blend_mrt[2];
    ID3D12Resource *text_effect_buffer;
    ID3D12Resource *text_effect_dummy;
    UINT32 gpu_text_effect_capacity;
    D3D12_RESOURCE_STATES text_effect_state;
    D3D12_RESOURCE_STATES rollback_text_effect_state;
    ID3D12DescriptorHeap *srv_heap;          /* shader-visible, 1 SRV (atlas)  */
    ID3D12Resource *text_buffer;             /* record per-testo, 32 B         */
    ID3D12Resource *glyph_buffer;            /* istanze-glifo, 32 B            */
    ID3D12Resource *atlas_tex;               /* R8_UNORM, SDF                  */
    UINT32 gpu_text_capacity, gpu_glyph_capacity;
    UINT32 gpu_atlas_w, gpu_atlas_h;
    D3D12_RESOURCE_STATES text_state, glyph_state, atlas_state;
    UINT32 order_gpu_synced;

    /* Scena delle sprite: vive in pbe_sprite.dll. Stesso device/queue/swap chain. */
    PbeSpriteScene *sp;
    ID3D12RootSignature *sprite_fast_root;
    ID3D12PipelineState *sprite_fast_pipeline;
    ID3D12PipelineState *sprite_fast_pipeline_mrt;
    ID3D12PipelineState *sprite_fast_pipeline_blend[2];
    ID3D12PipelineState *sprite_fast_pipeline_blend_mrt[2];
    ID3D12RootSignature *sprite_root;
    ID3D12PipelineState *sprite_pipeline;
    ID3D12PipelineState *sprite_pipeline_mrt;
    ID3D12PipelineState *sprite_pipeline_blend[2];
    ID3D12PipelineState *sprite_pipeline_blend_mrt[2];
    ID3D12DescriptorHeap *sprite_srv_heap;
    UINT32 sprite_srv_capacity;
    UINT32 sprite_srv_stride;
    int sprite_bindless;
    int sprite_pipelines_ready;
    int sprite_tier_mode;
    int sprite_normal_maps_active;
    ID3D12Resource *sprite_dummy_tex;
    D3D12_RESOURCE_STATES sprite_dummy_state;
    ID3D12Resource **sprite_gpu_tex;
    D3D12_RESOURCE_STATES *sprite_gpu_tex_state;
    UINT32 *sprite_gpu_tex_gen;
    UINT32 sprite_gpu_tex_cap;
    ID3D12Resource *sprite_buffer;
    ID3D12Resource *sprite_order_buffer;
    UINT32 gpu_sprite_capacity;
    UINT32 gpu_sprite_order_capacity;
    UINT32 sprite_order_gpu_synced;
    int sprite_default_synced;
    D3D12_RESOURCE_STATES sprite_state;
    D3D12_RESOURCE_STATES sprite_order_state;
    SpriteDrawRun *sprite_runs;
    UINT32 sprite_run_count;
    UINT32 sprite_run_cap;
    UINT32 *sprite_uploaded_ids;
    UINT32 *sprite_uploaded_gens;
    D3D12_RESOURCE_STATES *sprite_uploaded_old_states;
    UINT32 sprite_uploaded_count;
    UINT32 sprite_uploaded_cap;
    D3D12_RESOURCE_STATES rollback_sprite_dummy_state;
    int rollback_sprite_dummy_valid;
    D3D12_RESOURCE_STATES rollback_sprite_state;
    D3D12_RESOURCE_STATES rollback_sprite_order_state;
    int rollback_sprite_default_synced;
    UINT32 rollback_sprite_order_gpu_synced;
    int rollback_sprite_valid;
    /* Scena delle linee: vive in pbe_line.dll. Geometria nativa DX12. */
    PbeLineScene *ln;
    ID3D12RootSignature *line_root;
    ID3D12PipelineState *line_pipeline;
    ID3D12PipelineState *line_pipeline_mrt;
    ID3D12PipelineState *line_pipeline_blend[2];
    ID3D12PipelineState *line_pipeline_blend_mrt[2];
    int material_mrt_normal_mode;
    ID3D12Resource *line_vertex_buffer;
    UINT32 gpu_line_vertex_capacity;
    D3D12_RESOURCE_STATES line_vertex_state;
    D3D12_RESOURCE_STATES rollback_line_vertex_state;
    int rollback_line_valid;
    LineDrawRun *line_runs;
    UINT32 line_run_count;
    UINT32 line_run_cap;
    D3D12_RESOURCE_STATES rollback_text_state;
    D3D12_RESOURCE_STATES rollback_glyph_state;
    D3D12_RESOURCE_STATES rollback_atlas_state;
    int rollback_text_valid;

    PbeZDrawItem *z_draw_items;
    PbeZDrawItem *z_draw_tmp;
    UINT32 z_draw_count;
    UINT32 z_draw_capacity;
    UINT32 z_type_count[PBE_Z_TYPE_COUNT];
    int z_order_active;

    /* Native GPU particle stream (lazy PSO & per-frame upload). */
    ID3D12RootSignature *particle_root;
    ID3D12PipelineState *particle_pipeline;
    ID3D12PipelineState *particle_pipeline_mrt;
    ID3D12PipelineState *particle_pipeline_blend[2];
    ID3D12PipelineState *particle_pipeline_blend_mrt[2];
    int32_t *particle_z;
    uint8_t *particle_blend;
    uint16_t *particle_clip;
    UINT32 particle_draw_count;
    UINT32 particle_scratch_cap;

    /* Native GPU frustum-culled tilemap stream. */
    int32_t *tilemap_z;
    uint8_t *tilemap_blend;
    uint16_t *tilemap_clip;
    UINT32 tilemap_draw_count;
    UINT32 tilemap_scratch_cap;

    /* Scissor / Clip rect table (slot 0 = disabled / full viewport). */
    D3D12_RECT clip_rects[PBE_CLIP_RECT_MAX];
    uint8_t clip_valid[PBE_CLIP_RECT_MAX];

    /* Generation tracking for CPU MemoryTrim/ClearAll GPU resync. */
    uint64_t sc_gen, sp_gen, tx_gen, ln_gen;

    /* Optional runtime resolver for pbe_window.dll!EventPollGamepads. */
    void (*poll_gamepads)(void);
    int poll_gamepads_resolved;

    UINT_PTR motion_timer_id;
    int motion_timer_active;
    HANDLE frame_wait;   /* waitable object DXGI: un segnale per ogni refresh disponibile */
    int frame_wait_acquired;
    HANDLE fps_timer;    /* timer Windows ad alta risoluzione per il frame pacing */
    int fps_timer_high_res;
    int modal;           /* 1 durante drag/resize della finestra (il loop non gira) */
    int frame_motion_active; /* frame loop proprietario del rendering durante il moto */

    volatile LONG target_fps; /* 0 = solo V-Sync; altrimenti limite massimo */
    UINT present_interval;    /* Present sincronizzato ogni N refresh */
    int fps_software;         /* 1 solo se DXGI non puo' rappresentare il target */
    LARGE_INTEGER fps_last_counter;
    int fps_clock_valid;
    double display_refresh_period;
    UINT display_nominal_hz;
    LARGE_INTEGER motion_last_qpc;
    int motion_clock_valid;
    double motion_dt_residual;
    double frame_motion_dt;
    int frame_motion_dt_valid;
    int last_present_occluded;
    UINT vsync_fast_streak;
    UINT motion_timer_interval;

    int minimized;

    volatile LONG wake_pending;
    volatile LONG loop_running;
    volatile LONG fence_wait_active; /* WaitFence processa i messaggi senza rientrare nel renderer */
    volatile LONG quit_requested;    /* WM_DESTROY termina questo loop anche con altre finestre aperte */
    volatile LONG draw_pump_active;  /* evita rientranza in Dx12Draw/Dx12PollEvents */
    volatile LONG device_lost;       /* 1 se TDR / device removed / hung */
    volatile LONG last_hresult;
    float time_scale;
    uint32_t color_space;
    ID3D12PipelineLibrary *pso_lib;
    uint8_t *pso_lib_blob;
    int pso_lib_dirty;
    void *retired_res;
    UINT32 retired_count;
    UINT32 retired_capacity;
    /* Native 2D Camera (identity = zero GPU/CPU cost). */
    float cam_x, cam_y, cam_zoom, cam_rotation;
    int cam_bounds_enabled;
    float cam_min_x, cam_min_y, cam_max_x, cam_max_y;
    int cam_follow_active;
    uint32_t cam_follow_kind;
    int32_t cam_follow_id;
    uint64_t cam_follow_gen;
    float cam_follow_smooth, cam_follow_ox, cam_follow_oy;
    float cam_shake_amp, cam_shake_dur, cam_shake_elapsed, cam_shake_freq;
    uint32_t cam_shake_seed;
    LARGE_INTEGER cam_last_qpc;
    int cam_clock_valid;
    float cam_gpu[6];
    float cam_inv[6];
    float cam_world_bounds[4];
    int camera_active;
    uint64_t camera_version;
    float cam_shake_cur_x, cam_shake_cur_y;
    /* 2.5D Extruded Rect + C Y-Sort + Z-Band Parallax (zero cost when OFF). */
    ID3D12RootSignature *extrude_root;
    ID3D12PipelineState *extrude_pipeline;
    ID3D12PipelineState *extrude_pipeline_mrt;
    ID3D12Resource *extrude_buffer;
    UINT32 gpu_extrude_capacity;
    D3D12_RESOURCE_STATES extrude_state;
    int extrude_draw_active;
    UINT32 reserve_rects, reserve_sprites, reserve_text_records, reserve_text_glyphs, reserve_line_vertices;
    UINT64 limit_sprite_slots, limit_upload_bytes, limit_shadow_blockers;
    D3D12_RESOURCE_STATES rollback_extrude_state;
    int y_sort_enabled;
    UINT32 *ysort_rect_order;
    PbeYSortEntry *ysort_rect_entries;
    UINT32 ysort_rect_cap;
    UINT32 *ysort_sprite_order;
    PbeYSortEntry *ysort_sprite_entries;
    UINT32 ysort_sprite_cap;
    PbeParallaxBand *cam_parallax;
    UINT32 cam_parallax_count, cam_parallax_capacity;
    /* 2.5D Extruded Text, Sprite/GIF e Line (zero cost when OFF). */
    ID3D12RootSignature *text_extrude_root;
    ID3D12PipelineState *text_extrude_pipeline;
    ID3D12PipelineState *text_extrude_pipeline_mrt;
    ID3D12Resource *text_extrude_buffer;
    UINT32 gpu_text_extrude_capacity;
    D3D12_RESOURCE_STATES text_extrude_state;
    D3D12_RESOURCE_STATES rollback_text_extrude_state;
    int text_extrude_active;
    ID3D12RootSignature *sprite_extrude_root;
    ID3D12PipelineState *sprite_extrude_pipeline;
    ID3D12PipelineState *sprite_extrude_pipeline_mrt;
    ID3D12Resource *sprite_extrude_buffer;
    UINT32 gpu_sprite_extrude_capacity;
    D3D12_RESOURCE_STATES sprite_extrude_state;
    D3D12_RESOURCE_STATES rollback_sprite_extrude_state;
    int sprite_extrude_active;
    ID3D12RootSignature *line_extrude_root;
    ID3D12PipelineState *line_extrude_pipeline;
    ID3D12PipelineState *line_extrude_pipeline_mrt;
} DX;

static SRWLOCK g_cam_snap_lock = SRWLOCK_INIT;
static HWND g_cam_snap_win = NULL;
static float g_cam_snap_inv[6];
static float g_cam_snap_eff_x = 0.0f;
static float g_cam_snap_eff_y = 0.0f;
static float g_cam_snap_zoom = 1.0f;
static float g_cam_snap_rot = 0.0f;
static float g_cam_snap_vw = 1.0f;
static float g_cam_snap_vh = 1.0f;
static PbeParallaxBand *g_cam_snap_parallax = NULL;
static UINT32 g_cam_snap_parallax_count = 0u;
static UINT32 g_cam_snap_parallax_cap = 0u;
static int g_cam_snap_active = 0;

typedef struct PbeRetiredResource {
    ID3D12Resource *res;
    UINT64 fence_value;
    int unmap;
} PbeRetiredResource;

static DX * volatile g_dx = NULL;
static int WaitAll(DX *d);
static int PumpWindowMessages(DX *d);
static int PumpSingleWindowMessages(DX *d);
static void ReleaseRectPipelines(DX *d);
static void ReleaseRectExtrudeBuffer(DX *d);
static HRESULT EnsureRectExtrudeGpuResources(DX *d, UINT32 need_instances,
                                             FrameResources *frame, int *resized);
static void RectPsoCommon(D3D12_GRAPHICS_PIPELINE_STATE_DESC *pso,
                          ID3D12RootSignature *root);
static void RecordVignetteDraw(DX *d, ID3D12GraphicsCommandList *list);
static void ReleaseLightTargets(DX *d);
static HRESULT DropLightNormalTarget(DX *d);
static HRESULT EnsureLightTargets(DX *d, int need_normals);
static int MotionTimerSync(DX *d);
static void ReleaseBloomTargets(DX *d);
static HRESULT EnsureBloomTargets(DX *d);
static HRESULT CreateBloomPipelines(DX *d);
static HRESULT EnsureMaterialPipelines(DX *d);
static void RecordBloomPasses(DX *d, FrameResources *f);

static int ZDrawEnsure(DX *d, UINT32 required)
{
    UINT32 cap = d->z_draw_capacity ? d->z_draw_capacity : 64u;
    PbeZDrawItem *items, *tmp;
    size_t bytes;
    if (required <= d->z_draw_capacity) return 1;
    while (cap < required) {
        if (cap > UINT32_MAX / 2u) { cap = required; break; }
        cap *= 2u;
    }
    if (!CheckedMulSize((size_t)cap, sizeof(*items), &bytes)) return 0;
    items = (PbeZDrawItem *)realloc(d->z_draw_items, bytes);
    if (!items) return 0;
    tmp = (PbeZDrawItem *)realloc(d->z_draw_tmp, bytes);
    if (!tmp) { d->z_draw_items = items; return 0; }
    d->z_draw_items = items;
    d->z_draw_tmp = tmp;
    d->z_draw_capacity = cap;
    return 1;
}

static int ZDrawPushEx(DX *d, int32_t z, float sort_y, UINT32 type,
                       UINT32 start, UINT32 count, UINT64 order,
                       uint8_t blend_mode, uint16_t clip_id)
{
    PbeZDrawItem *item;
    if (!count) return 1;
    if (d->z_draw_count > 0u && (type != PBE_Z_LINE || !(d->ln && d->ln->extrude_count))) {
        PbeZDrawItem *last = &d->z_draw_items[d->z_draw_count - 1u];
        if (last->type == type && last->z == z &&
            last->sort_y == sort_y &&
            last->blend_mode == blend_mode &&
            last->clip_id == clip_id &&
            last->start + last->count == start) {
            last->count += count;
            return 1;
        }
    }
    if (d->z_draw_count == UINT32_MAX ||
        !ZDrawEnsure(d, d->z_draw_count + 1u)) return 0;
    item = &d->z_draw_items[d->z_draw_count++];
    item->z = z;
    item->sort_y = sort_y;
    item->type = type;
    item->start = start;
    item->count = count;
    item->slot = INVALID_SLOT;
    item->order = order;
    item->blend_mode = blend_mode;
    item->clip_id = clip_id;
    ++d->z_type_count[type];
    return 1;
}

static int ZDrawPushY(DX *d, int32_t z, float sort_y, UINT32 type,
                      UINT32 start, UINT32 count, UINT64 order)
{
    return ZDrawPushEx(d, z, sort_y, type, start, count, order, 0u, 0u);
}

static int ZDrawBefore(const PbeZDrawItem *a, const PbeZDrawItem *b)
{
    if (a->z != b->z) return a->z < b->z ? -1 : 1;
    if (a->type != b->type) return a->type < b->type ? -1 : 1;
    if (a->order != b->order) return a->order < b->order ? -1 : 1;
    return 0;
}

static int ZDrawSortCmp(const void *pa, const void *pb)
{
    const PbeZDrawItem *a = (const PbeZDrawItem *)pa;
    const PbeZDrawItem *b = (const PbeZDrawItem *)pb;
    if (a->z != b->z) return a->z < b->z ? -1 : 1;
    if (a->sort_y != b->sort_y) return a->sort_y < b->sort_y ? -1 : 1;
    if (a->type != b->type) return a->type < b->type ? -1 : 1;
    if (a->order != b->order) return a->order < b->order ? -1 : 1;
    return 0;
}

static int YSortEntryCmp(const void *pa, const void *pb)
{
    const PbeYSortEntry *a = (const PbeYSortEntry *)pa;
    const PbeYSortEntry *b = (const PbeYSortEntry *)pb;
    if (a->z != b->z) return a->z < b->z ? -1 : 1;
    if (a->sort_y != b->sort_y) return a->sort_y < b->sort_y ? -1 : 1;
    if (a->order != b->order) return a->order < b->order ? -1 : 1;
    return 0;
}

static void ZDrawMergeTypes(DX *d)
{
    if (d->y_sort_enabled) {
        if (d->z_draw_count > 1u)
            qsort(d->z_draw_items, d->z_draw_count, sizeof(*d->z_draw_items), ZDrawSortCmp);
        return;
    }
    UINT32 starts[PBE_Z_TYPE_COUNT];
    UINT32 ends[PBE_Z_TYPE_COUNT];
    UINT32 next[PBE_Z_TYPE_COUNT];
    UINT32 acc = 0u;
    for (UINT32 t = 0u; t < PBE_Z_TYPE_COUNT; ++t) {
        starts[t] = acc;
        acc += d->z_type_count[t];
        ends[t] = acc;
        next[t] = starts[t];
    }
    for (UINT32 out = 0; out < d->z_draw_count; ++out) {
        UINT32 best = UINT32_MAX;
        for (UINT32 type = 0; type < PBE_Z_TYPE_COUNT; ++type) {
            if (next[type] >= ends[type]) continue;
            if (best == UINT32_MAX ||
                ZDrawBefore(&d->z_draw_items[next[type]],
                            &d->z_draw_items[next[best]]) < 0)
                best = type;
        }
        d->z_draw_tmp[out] = d->z_draw_items[next[best]++];
    }
    if (d->z_draw_count)
        memcpy(d->z_draw_items, d->z_draw_tmp,
               (size_t)d->z_draw_count * sizeof(*d->z_draw_items));
}
static HRESULT LightPrepare(DX *d, FrameResources *f, UINT32 *draw);
static HRESULT ShadowPrepare(DX *d, FrameResources *f, UINT32 *count);
static HRESULT ReflectionPrepare(DX *d, FrameResources *f, UINT32 *count);
static HRESULT ResolveTrackedBounds(DX *d);
static void ShadowBoxGeometryFree(PbeShadowBox *box);
static PbeReflectionSurface *ReflectionUpsert(DX *d, int32_t id, int *created);
static int ReflectionArgsValid(float opacity, float fade, float blur,
                               float r, float g, float b);
static void RecordLightPasses(DX *d, FrameResources *f,
                              D3D12_CPU_DESCRIPTOR_HANDLE backbuffer_rtv,
                              UINT32 count, UINT32 shadow_count,
                              UINT32 reflection_count);
static int LightSnapshot(unsigned kind, const int32_t *ids, uint32_t count,
                         float *xywh, uint8_t *state);
static uint64_t LightTargetGen(unsigned kind, int32_t id);
static volatile LONG g_init_lock = 0;
static volatile LONG g_last_hresult = (LONG)S_OK;


typedef struct PbeCmdStateCache {
    ID3D12RootSignature *root_sig;
    ID3D12PipelineState *pso;
    ID3D12DescriptorHeap *srv_heap;
    D3D_PRIMITIVE_TOPOLOGY topology;
    int viewport_set;
    UINT32 last_kind;
    int32_t last_z;
    int has_layer_cam;
    uint16_t clip_id;
    int has_custom_scissor;
} PbeCmdStateCache;

static void ApplyBlendModeDesc(D3D12_RENDER_TARGET_BLEND_DESC *rt,
                               uint32_t mode, int premultiplied)
{
    rt->BlendEnable = TRUE;
    rt->LogicOpEnable = FALSE;
    rt->RenderTargetWriteMask = D3D12_COLOR_WRITE_ENABLE_ALL;
    if (mode == PBE_BLEND_ADDITIVE) {
        rt->SrcBlend = premultiplied ? D3D12_BLEND_ONE : D3D12_BLEND_SRC_ALPHA;
        rt->DestBlend = D3D12_BLEND_ONE;
        rt->BlendOp = D3D12_BLEND_OP_ADD;
        rt->SrcBlendAlpha = D3D12_BLEND_ONE;
        rt->DestBlendAlpha = D3D12_BLEND_ONE;
        rt->BlendOpAlpha = D3D12_BLEND_OP_ADD;
    } else if (mode == PBE_BLEND_MULTIPLY) {
        rt->SrcBlend = D3D12_BLEND_DEST_COLOR;
        rt->DestBlend = D3D12_BLEND_INV_SRC_ALPHA;
        rt->BlendOp = D3D12_BLEND_OP_ADD;
        rt->SrcBlendAlpha = D3D12_BLEND_ZERO;
        rt->DestBlendAlpha = D3D12_BLEND_ONE;
        rt->BlendOpAlpha = D3D12_BLEND_OP_ADD;
    } else {
        rt->SrcBlend = premultiplied ? D3D12_BLEND_ONE : D3D12_BLEND_SRC_ALPHA;
        rt->DestBlend = D3D12_BLEND_INV_SRC_ALPHA;
        rt->BlendOp = D3D12_BLEND_OP_ADD;
        rt->SrcBlendAlpha = D3D12_BLEND_ONE;
        rt->DestBlendAlpha = D3D12_BLEND_INV_SRC_ALPHA;
        rt->BlendOpAlpha = D3D12_BLEND_OP_ADD;
    }
}

static inline ID3D12PipelineState *PickBlendPso(
    ID3D12PipelineState *base, ID3D12PipelineState *base_mrt,
    ID3D12PipelineState *const blend[2], ID3D12PipelineState *const blend_mrt[2],
    uint8_t blend_mode, int lighting)
{
    if (blend_mode == PBE_BLEND_ADDITIVE || blend_mode == PBE_BLEND_MULTIPLY) {
        UINT32 bi = (UINT32)(blend_mode - 1u);
        ID3D12PipelineState *p = lighting ? blend_mrt[bi] : blend[bi];
        if (p) return p;
    }
    return lighting ? base_mrt : base;
}

static inline void ApplyClipScissor(DX *d, ID3D12GraphicsCommandList *list,
                                    uint16_t clip_id, PbeCmdStateCache *cache)
{
    if (clip_id >= PBE_CLIP_RECT_MAX || !d->clip_valid[clip_id])
        clip_id = 0u;
    if (cache && cache->viewport_set && cache->clip_id == clip_id)
        return;
    if (clip_id == 0u) {
        ID3D12GraphicsCommandList_RSSetScissorRects(list, 1, &d->scissor);
        if (cache) { cache->clip_id = 0u; cache->has_custom_scissor = 0; }
    } else {
        D3D12_RECT r = d->clip_rects[clip_id];
        if (r.left < 0) r.left = 0;
        if (r.top < 0) r.top = 0;
        if (r.right > (LONG)d->width) r.right = (LONG)d->width;
        if (r.bottom > (LONG)d->height) r.bottom = (LONG)d->height;
        if (r.right < r.left) r.right = r.left;
        if (r.bottom < r.top) r.bottom = r.top;
        ID3D12GraphicsCommandList_RSSetScissorRects(list, 1, &r);
        if (cache) { cache->clip_id = clip_id; cache->has_custom_scissor = 1; }
    }
}

static inline uint8_t SceneSlotBlend(const uint8_t *arr, UINT32 cap, UINT32 slot)
{
    return (arr && slot < cap && arr[slot] < PBE_BLEND_MODE_COUNT) ? arr[slot] : 0u;
}

static inline uint16_t SceneSlotClip(const uint16_t *arr, UINT32 cap, UINT32 slot)
{
    return (arr && slot < cap && arr[slot] < PBE_CLIP_RECT_MAX) ? arr[slot] : 0u;
}

static inline void CmdSetTopology(ID3D12GraphicsCommandList *list,
                                  PbeCmdStateCache *cache,
                                  D3D_PRIMITIVE_TOPOLOGY topo)
{
    if (!cache || cache->topology != topo) {
        ID3D12GraphicsCommandList_IASetPrimitiveTopology(list, topo);
        if (cache) cache->topology = topo;
    }
}

static inline void CmdSetPso(ID3D12GraphicsCommandList *list,
                             PbeCmdStateCache *cache,
                             ID3D12PipelineState *pso)
{
    if (!cache || cache->pso != pso) {
        ID3D12GraphicsCommandList_SetPipelineState(list, pso);
        if (cache) cache->pso = pso;
    }
}

/* Gli array di texture senza dimensione (Texture2D Tex[] del Tier 3, SM 5.1) sono accettati da
   fxc solo con D3DCOMPILE_ENABLE_UNBOUNDED_DESCRIPTOR_TABLES. Il flag e' richiesto soltanto per i
   target 5.1; per i target 5.0 le opzioni restano identiche a prima. */
#ifndef D3DCOMPILE_ENABLE_UNBOUNDED_DESCRIPTOR_TABLES
#define D3DCOMPILE_ENABLE_UNBOUNDED_DESCRIPTOR_TABLES (1u << 20)
#endif
static UINT SceneShaderFlags(const char *target)
{
    UINT flags = D3DCOMPILE_OPTIMIZATION_LEVEL3;
    if (target && strstr(target, "_5_1")) flags |= D3DCOMPILE_ENABLE_UNBOUNDED_DESCRIPTOR_TABLES;
    return flags;
}

/* ========================================================================= */
/* Precompiled Shader Bytecode Lookup + Minimal C COM ID3DBlob               */
/* ========================================================================= */
#ifndef PBE_NO_PRECOMPILED_SHADERS
#include "pbe_shaders_bc.h"
#else
static inline int PbeFindPrecompiledShader(uint64_t key, const void **out_ptr, size_t *out_len)
{ (void)key; (void)out_ptr; (void)out_len; return 0; }
#endif

static uint64_t PbeShaderFnvMix(uint64_t h, const void *data, size_t len)
{
    const uint8_t *p = (const uint8_t *)data;
    for (size_t i = 0u; i < len; ++i) {
        h ^= (uint64_t)p[i];
        h *= UINT64_C(0x100000001b3);
    }
    return h;
}

static uint64_t PbeComputeShaderKey(const char *src, SIZE_T bytes,
                                    const D3D_SHADER_MACRO *defines,
                                    const char *entry, const char *target)
{
    uint64_t h = UINT64_C(0xcbf29ce484222325);
    const char sep = 0;
    h = PbeShaderFnvMix(h, entry ? entry : "", entry ? strlen(entry) : 0u);
    h = PbeShaderFnvMix(h, &sep, 1u);
    h = PbeShaderFnvMix(h, target ? target : "", target ? strlen(target) : 0u);
    h = PbeShaderFnvMix(h, &sep, 1u);
    if (defines) {
        for (const D3D_SHADER_MACRO *m = defines; m->Name; ++m) {
            h = PbeShaderFnvMix(h, m->Name, strlen(m->Name));
            h = PbeShaderFnvMix(h, "=", 1u);
            if (m->Definition) h = PbeShaderFnvMix(h, m->Definition, strlen(m->Definition));
            h = PbeShaderFnvMix(h, ";", 1u);
        }
    }
    h = PbeShaderFnvMix(h, &sep, 1u);
    if (src && bytes) h = PbeShaderFnvMix(h, src, (size_t)bytes);
    return h;
}

typedef struct PbeStaticBlob {
    ID3D10BlobVtbl *lpVtbl;
    const void *data;
    SIZE_T size;
    LONG refs;
} PbeStaticBlob;

static HRESULT STDMETHODCALLTYPE PbeBlob_QI(ID3D10Blob *self, REFIID riid, void **ppv)
{
    (void)riid;
    if (!ppv) return E_POINTER;
    *ppv = self;
    InterlockedIncrement(&((PbeStaticBlob *)self)->refs);
    return S_OK;
}
static ULONG STDMETHODCALLTYPE PbeBlob_AddRef(ID3D10Blob *self)
{
    return (ULONG)InterlockedIncrement(&((PbeStaticBlob *)self)->refs);
}
static ULONG STDMETHODCALLTYPE PbeBlob_Release(ID3D10Blob *self)
{
    LONG r = InterlockedDecrement(&((PbeStaticBlob *)self)->refs);
    if (r == 0) free(self);
    return (ULONG)r;
}
static LPVOID STDMETHODCALLTYPE PbeBlob_GetBufferPointer(ID3D10Blob *self)
{
    return (LPVOID)((PbeStaticBlob *)self)->data;
}
static SIZE_T STDMETHODCALLTYPE PbeBlob_GetBufferSize(ID3D10Blob *self)
{
    return ((PbeStaticBlob *)self)->size;
}
static ID3D10BlobVtbl g_pbe_static_blob_vtbl = {
    PbeBlob_QI, PbeBlob_AddRef, PbeBlob_Release,
    PbeBlob_GetBufferPointer, PbeBlob_GetBufferSize
};

static HRESULT PbeD3DCompile(LPCVOID src, SIZE_T bytes, LPCSTR src_name,
                             const D3D_SHADER_MACRO *defines, ID3DInclude *inc,
                             LPCSTR entry, LPCSTR target, UINT flags1, UINT flags2,
                             ID3DBlob **out_code, ID3DBlob **out_errors)
{
    if (out_errors) *out_errors = NULL;
    if (!inc && src && bytes) {
        uint64_t key = PbeComputeShaderKey((const char *)src, bytes, defines, entry, target);
        const void *ptr = NULL;
        size_t len = 0u;
        if (PbeFindPrecompiledShader(key, &ptr, &len) && ptr && len) {
            PbeStaticBlob *b = (PbeStaticBlob *)malloc(sizeof(PbeStaticBlob));
            if (b) {
                b->lpVtbl = &g_pbe_static_blob_vtbl;
                b->data = ptr;
                b->size = (SIZE_T)len;
                b->refs = 1;
                *out_code = (ID3DBlob *)b;
                return S_OK;
            }
        }
    }
    return D3DCompile(src, bytes, src_name, defines, inc, entry, target, flags1, flags2, out_code, out_errors);
}

/* ========================================================================= */
/* PSO Disk Cache (%LOCALAPPDATA%\PyBitEngine\pso.cache)                     */
/* ========================================================================= */
typedef struct PbePsoCacheHeader {
    uint32_t magic;   /* 'PBPC' */
    uint32_t version; /* 1 */
    LUID luid;
    uint32_t blob_bytes;
    uint32_t reserved;
} PbePsoCacheHeader;

static int PsoCachePath(wchar_t *out, size_t cap, int create_dir)
{
    wchar_t base[MAX_PATH];
    DWORD n = GetEnvironmentVariableW(L"LOCALAPPDATA", base, MAX_PATH);
    if (!n || n + 32u >= cap) return 0;
    wcscpy(out, base);
    wcscat(out, L"\\PyBitEngine");
    if (create_dir) (void)CreateDirectoryW(out, NULL);
    wcscat(out, L"\\pso.cache");
    return 1;
}

static void PsoCacheOpen(DX *d)
{
    static const GUID k_iid_dev1 = {
        0x77acce80, 0x638e, 0x4e65,
        {0x88, 0x95, 0xc1, 0xf2, 0x33, 0x86, 0x86, 0x3e}
    };
    static const GUID k_iid_plib = {
        0xc64226a8, 0x9201, 0x46af,
        {0xb4, 0xcc, 0x53, 0xfb, 0x9f, 0xf7, 0x41, 0x4f}
    };
    if (!d || !d->device || d->pso_lib) return;
    ID3D12Device1 *dev1 = NULL;
    if (FAILED(ID3D12Device_QueryInterface(d->device, &k_iid_dev1, (void **)&dev1)) || !dev1)
        return;
    LUID luid = ID3D12Device_GetAdapterLuid(d->device);
    uint8_t *blob = NULL;
    SIZE_T blob_sz = 0u;
    wchar_t path[MAX_PATH];
    if (PsoCachePath(path, MAX_PATH, 0)) {
        HANDLE hf = CreateFileW(path, GENERIC_READ, FILE_SHARE_READ, NULL,
                                OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
        if (hf != INVALID_HANDLE_VALUE) {
            LARGE_INTEGER fsz;
            if (GetFileSizeEx(hf, &fsz) && fsz.QuadPart >= (LONGLONG)sizeof(PbePsoCacheHeader) &&
                fsz.QuadPart < (LONGLONG)(64u * 1024u * 1024u)) {
                PbePsoCacheHeader hdr;
                DWORD rd = 0u;
                if (ReadFile(hf, &hdr, sizeof(hdr), &rd, NULL) && rd == sizeof(hdr) &&
                    hdr.magic == 0x43504250u && hdr.version == 1u &&
                    hdr.luid.LowPart == luid.LowPart && hdr.luid.HighPart == luid.HighPart &&
                    (LONGLONG)(sizeof(hdr) + hdr.blob_bytes) == fsz.QuadPart && hdr.blob_bytes > 0u) {
                    blob = (uint8_t *)malloc(hdr.blob_bytes);
                    if (blob && ReadFile(hf, blob, hdr.blob_bytes, &rd, NULL) && rd == hdr.blob_bytes) {
                        blob_sz = (SIZE_T)hdr.blob_bytes;
                    } else {
                        free(blob); blob = NULL;
                    }
                }
            }
            CloseHandle(hf);
        }
    }
    ID3D12PipelineLibrary *lib = NULL;
    HRESULT hr = E_FAIL;
    if (blob && blob_sz) {
        hr = ID3D12Device1_CreatePipelineLibrary(dev1, blob, blob_sz, &k_iid_plib, (void **)&lib);
        if (SUCCEEDED(hr) && lib) {
            d->pso_lib_blob = blob; /* D3D12 retains raw pointer for lifetime of pso_lib */
            blob = NULL;
        }
    }
    free(blob);
    if (FAILED(hr) || !lib) {
        hr = ID3D12Device1_CreatePipelineLibrary(dev1, NULL, 0u, &k_iid_plib, (void **)&lib);
    }
    if (SUCCEEDED(hr) && lib) {
        d->pso_lib = lib;
        d->pso_lib_dirty = 0;
    }
    ID3D12Device1_Release(dev1);
}

static void PsoCacheSave(DX *d)
{
    if (!d || !d->pso_lib) return;
    if (d->pso_lib_dirty && d->device) {
        SIZE_T sz = ID3D12PipelineLibrary_GetSerializedSize(d->pso_lib);
        if (sz > 0u && sz < (SIZE_T)(64u * 1024u * 1024u)) {
            uint8_t *buf = (uint8_t *)malloc(sz);
            if (buf && SUCCEEDED(ID3D12PipelineLibrary_Serialize(d->pso_lib, buf, sz))) {
                wchar_t path[MAX_PATH];
                if (PsoCachePath(path, MAX_PATH, 1)) {
                    HANDLE hf = CreateFileW(path, GENERIC_WRITE, 0u, NULL,
                                            CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
                    if (hf != INVALID_HANDLE_VALUE) {
                        PbePsoCacheHeader hdr;
                        memset(&hdr, 0, sizeof(hdr));
                        hdr.magic = 0x43504250u;
                        hdr.version = 1u;
                        hdr.luid = ID3D12Device_GetAdapterLuid(d->device);
                        hdr.blob_bytes = (uint32_t)sz;
                        DWORD wr = 0u;
                        (void)WriteFile(hf, &hdr, sizeof(hdr), &wr, NULL);
                        (void)WriteFile(hf, buf, (DWORD)sz, &wr, NULL);
                        CloseHandle(hf);
                    }
                }
            }
            free(buf);
        }
    }
    ID3D12PipelineLibrary_Release(d->pso_lib);
    d->pso_lib = NULL;
    free(d->pso_lib_blob);
    d->pso_lib_blob = NULL;
    d->pso_lib_dirty = 0;
}

static HRESULT PbeCreateGraphicsPso(DX *d, const D3D12_GRAPHICS_PIPELINE_STATE_DESC *desc,
                                    REFIID riid, void **out_pso)
{
    if (!d || !d->device || !desc || !out_pso) return E_INVALIDARG;
    if (d->pso_lib) {
        uint64_t h = UINT64_C(0xcbf29ce484222325);
        if (desc->VS.pShaderBytecode && desc->VS.BytecodeLength)
            h = PbeShaderFnvMix(h, desc->VS.pShaderBytecode, (size_t)desc->VS.BytecodeLength);
        if (desc->PS.pShaderBytecode && desc->PS.BytecodeLength)
            h = PbeShaderFnvMix(h, desc->PS.pShaderBytecode, (size_t)desc->PS.BytecodeLength);
        h = PbeShaderFnvMix(h, &desc->BlendState, sizeof(desc->BlendState));
        h = PbeShaderFnvMix(h, &desc->NumRenderTargets, sizeof(desc->NumRenderTargets));
        h = PbeShaderFnvMix(h, desc->RTVFormats, sizeof(desc->RTVFormats));
        h = PbeShaderFnvMix(h, &desc->PrimitiveTopologyType, sizeof(desc->PrimitiveTopologyType));
        h = PbeShaderFnvMix(h, &desc->RasterizerState, sizeof(desc->RasterizerState));
        h = PbeShaderFnvMix(h, &desc->InputLayout.NumElements, sizeof(desc->InputLayout.NumElements));
        wchar_t name[32];
        static const wchar_t k_hex[] = L"0123456789abcdef";
        name[0] = L'P'; name[1] = L'_';
        for (int i = 0; i < 16; ++i)
            name[2 + i] = k_hex[(h >> ((15 - i) * 4)) & 0xFu];
        name[18] = 0;
        if (SUCCEEDED(ID3D12PipelineLibrary_LoadGraphicsPipeline(d->pso_lib, name, desc, riid, out_pso)))
            return S_OK;
        HRESULT hr = ID3D12Device_CreateGraphicsPipelineState(d->device, desc, riid, out_pso);
        if (SUCCEEDED(hr) && *out_pso) {
            if (SUCCEEDED(ID3D12PipelineLibrary_StorePipeline(d->pso_lib, name, (ID3D12PipelineState *)*out_pso)))
                d->pso_lib_dirty = 1;
        }
        return hr;
    }
    return ID3D12Device_CreateGraphicsPipelineState(d->device, desc, riid, out_pso);
}

static HRESULT CreateMrtPso(DX *d, const D3D12_GRAPHICS_PIPELINE_STATE_DESC *base_desc,
    const char *src, size_t bytes, const char *vs_entry, const char *ps_entry,
    const char *vs_target, const char *ps_target, ID3D12PipelineState **mrt)
{
    ID3DBlob *vs = NULL, *ps = NULL, *errors = NULL;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC twin;
    HRESULT hr;
    D3D_SHADER_MACRO defines[4];
    UINT di = 0u;
    defines[di].Name = "MATERIAL_MRT";
    defines[di].Definition = "1";
    ++di;
    if (d->sprite_normal_maps_active) {
        defines[di].Name = "MATERIAL_NORMAL_TARGET";
        defines[di].Definition = "1";
        ++di;
    }
    if (!base_desc->BlendState.RenderTarget[0].BlendEnable) {
        defines[di].Name = "RECT_OPAQUE_NO_AA";
        defines[di].Definition = "1";
        ++di;
    }
    defines[di].Name = NULL;
    defines[di].Definition = NULL;
    hr = PbeD3DCompile(src, bytes, NULL, defines, NULL, vs_entry, vs_target,
        SceneShaderFlags(vs_target), 0, &vs, &errors);
    if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
    if (FAILED(hr)) goto done;
    hr = PbeD3DCompile(src, bytes, NULL, defines, NULL, ps_entry, ps_target,
        SceneShaderFlags(ps_target), 0, &ps, &errors);
    if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
    if (FAILED(hr)) goto done;
    twin = *base_desc;
    twin.NumRenderTargets = d->sprite_normal_maps_active ? 3u : 2u;
    twin.RTVFormats[1] = DXGI_FORMAT_R8G8B8A8_UNORM;
    if (d->sprite_normal_maps_active)
        twin.RTVFormats[2] = d->light_normal_format;
    twin.BlendState.IndependentBlendEnable = TRUE;
    twin.BlendState.RenderTarget[1] = twin.BlendState.RenderTarget[0];
    if (d->sprite_normal_maps_active) {
        twin.BlendState.RenderTarget[2] = twin.BlendState.RenderTarget[0];
        twin.BlendState.RenderTarget[2].SrcBlend = D3D12_BLEND_ONE;
        twin.BlendState.RenderTarget[2].DestBlend = D3D12_BLEND_INV_SRC_ALPHA;
        twin.BlendState.RenderTarget[2].SrcBlendAlpha = D3D12_BLEND_ONE;
        twin.BlendState.RenderTarget[2].DestBlendAlpha = D3D12_BLEND_INV_SRC_ALPHA;
    }
    twin.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
    twin.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
    twin.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
    twin.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    hr = PbeCreateGraphicsPso(d, &twin,
        &IID_ID3D12PipelineState, (void **)mrt);
done:
    if (vs) ID3D10Blob_Release(vs);
    if (ps) ID3D10Blob_Release(ps);
    return hr;
}

static HRESULT CreateScenePso(DX *d, D3D12_GRAPHICS_PIPELINE_STATE_DESC *desc,
    const char *src, size_t bytes, const char *vs_entry, const char *ps_entry,
    const char *vs_target, const char *ps_target,
    ID3D12PipelineState **original, ID3D12PipelineState **mrt, int mrt_only)
{
    HRESULT hr;
    if (mrt_only) {
        if (*mrt) return S_OK;
        return CreateMrtPso(d, desc, src, bytes, vs_entry, ps_entry,
                            vs_target, ps_target, mrt);
    }
    hr = PbeCreateGraphicsPso(d, desc,
        &IID_ID3D12PipelineState, (void **)original);
    if (FAILED(hr) || !d->light_pipeline) return hr;
    hr = CreateMrtPso(d, desc, src, bytes, vs_entry, ps_entry,
                      vs_target, ps_target, mrt);
    if (FAILED(hr)) { ID3D12PipelineState_Release(*original); *original = NULL; }
    return hr;
}

static HRESULT CreateSceneBlendPsos(DX *d, const D3D12_GRAPHICS_PIPELINE_STATE_DESC *base_desc,
    int premultiplied,
    const char *src, size_t bytes, const char *vs_entry, const char *ps_entry,
    const char *vs_target, const char *ps_target,
    ID3D12PipelineState *blend[2], ID3D12PipelineState *blend_mrt[2], int mrt_only)
{
    HRESULT hr = S_OK;
    for (UINT32 bi = 0u; bi < 2u; ++bi) {
        D3D12_GRAPHICS_PIPELINE_STATE_DESC desc = *base_desc;
        ApplyBlendModeDesc(&desc.BlendState.RenderTarget[0], bi + 1u, premultiplied);
        hr = CreateScenePso(d, &desc, src, bytes, vs_entry, ps_entry,
                            vs_target, ps_target, &blend[bi], &blend_mrt[bi], mrt_only);
        if (FAILED(hr)) return hr;
    }
    return S_OK;
}

static void ReleaseBlendPsos(ID3D12PipelineState *blend[2], ID3D12PipelineState *blend_mrt[2])
{
    for (UINT32 bi = 0u; bi < 2u; ++bi) {
        if (blend[bi]) { ID3D12PipelineState_Release(blend[bi]); blend[bi] = NULL; }
        if (blend_mrt[bi]) { ID3D12PipelineState_Release(blend_mrt[bi]); blend_mrt[bi] = NULL; }
    }
}

static void ReleaseBlendMrtPsos(ID3D12PipelineState *blend_mrt[2])
{
    for (UINT32 bi = 0u; bi < 2u; ++bi) {
        if (blend_mrt[bi]) { ID3D12PipelineState_Release(blend_mrt[bi]); blend_mrt[bi] = NULL; }
    }
}

#define HLSL_MATERIAL_FIELDS \
"#ifdef MATERIAL_MRT\n" \
"#define MATERIAL_FIELD nointerpolation float unlit : TEXCOORD7;\n" \
"#define MATERIAL_SET(o, value) o.unlit = (float)(value);\n" \
"#else\n#define MATERIAL_FIELD\n#define MATERIAL_SET(o, value)\n#endif\n" \
"#define MATERIAL_NORMAL(i) float3(0.0, 0.0, 1.0)\n" \
"#define SPRITE_NORMAL_WORLD(i,n) { float3 qn = (n); if (((i).flips & 1u) != 0u) qn.x = -qn.x; if (((i).flips & 2u) != 0u) qn.y = -qn.y; float qs = sin((i).rotation), qc = cos((i).rotation); return normalize(float3(qn.x * qc - qn.y * qs, qn.x * qs + qn.y * qc, qn.z)); }\n"
#define HLSL_MATERIAL_PIXEL(name) \
"#ifdef MATERIAL_MRT\n" \
"struct MaterialOutput { float4 scene : SV_Target0; float4 unlit : SV_Target1;\n" \
"#ifdef MATERIAL_NORMAL_TARGET\nfloat4 normal : SV_Target2;\n#endif\n};\n" \
"MaterialOutput " name "(V i) { float4 c = " name "Color(i); MaterialOutput o; o.scene = c; o.unlit = float4(c.rgb * i.unlit, c.a);\n" \
"#ifdef MATERIAL_NORMAL_TARGET\nfloat na = c.a * (1.0 - i.unlit); o.normal = float4(MATERIAL_NORMAL(i) * na, na);\n#endif\n" \
"return o; }\n" \
"#else\nfloat4 " name "(V i) : SV_Target { return " name "Color(i); }\n#endif\n"

#define HLSL_RECT_ROUNDED_PIXEL \
"float4 PSRectColor(V i)\n" \
"{\n" \
"#ifndef RECT_OPAQUE_NO_AA\n" \
"    if (i.size.x <= 0.0 || i.size.y <= 0.0) discard;\n" \
"    float2 px = max(float2(length(float2(ddx(i.local.x), ddy(i.local.x))), length(float2(ddx(i.local.y), ddy(i.local.y)))), float2(1e-4, 1e-4));\n" \
"    if ((i.border_flags & 1u) == 0u) {\n" \
"        if (i.radius <= 0.0) {\n" \
"            float2 lo = max(i.local - 0.5 * px, 0.0);\n" \
"            float2 hi = min(i.local + 0.5 * px, i.size);\n" \
"            float2 cov2 = max(hi - lo, 0.0) / px;\n" \
"            float cov = cov2.x * cov2.y;\n" \
"            if (cov <= 0.0) discard;\n" \
"            return float4(i.c.rgb, i.c.a * cov);\n" \
"        }\n" \
"        float old_r = min(i.radius, min(i.size.x, i.size.y) * 0.5);\n" \
"        float2 old_d = abs(i.local - i.size * 0.5) - (i.size * 0.5 - old_r);\n" \
"        float old_sd = length(max(old_d, 0.0)) + min(max(old_d.x, old_d.y), 0.0) - old_r;\n" \
"        float old_aa = max(length(float2(ddx(old_sd), ddy(old_sd))), 1e-4);\n" \
"        float old_cov = saturate(0.5 - old_sd / old_aa);\n" \
"        if (old_cov <= 0.0) discard;\n" \
"        return float4(i.c.rgb, i.c.a * old_cov);\n" \
"    }\n" \
"    if (i.border_width <= 0.0 && (i.border_flags & 2u) == 0u) discard;\n" \
"    if (i.border_width <= 0.0 && i.radius <= 0.0) {\n" \
"        float2 lo = max(i.local - 0.5 * px, 0.0);\n" \
"        float2 hi = min(i.local + 0.5 * px, i.size);\n" \
"        float2 cov2 = max(hi - lo, 0.0) / px;\n" \
"        float cov = cov2.x * cov2.y;\n" \
"        if (cov <= 0.0) discard;\n" \
"        return float4(i.c.rgb, i.c.a * cov);\n" \
"    }\n" \
"    float r = min(i.radius, min(i.size.x, i.size.y) * 0.5);\n" \
"    float2 d = abs(i.local - i.size * 0.5) - (i.size * 0.5 - r);\n" \
"    float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;\n" \
"    float aa = max(length(float2(ddx(sd), ddy(sd))), 1e-4);\n" \
"    float coverage = saturate(0.5 - sd / aa);\n" \
"    if (coverage <= 0.0) discard;\n" \
"    if (i.border_width <= 0.0) return float4(i.c.rgb, i.c.a * coverage);\n" \
"    float width = min(i.border_width, min(i.size.x, i.size.y) * 0.5);\n" \
"    float border_coverage = saturate(0.5 + (sd + width) / aa);\n" \
"    float4 fill_color = (i.border_flags & 2u) ? i.c : float4(i.border_color.rgb, 0.0);\n" \
"    float4 color = lerp(fill_color, i.border_color, border_coverage);\n" \
"    color.a *= coverage;\n" \
"    if (color.a <= 0.0) discard;\n" \
"    return color;\n" \
"#else\n" \
"    if ((i.border_flags & 1u) == 0u) {\n" \
"        if (i.radius <= 0.0) return i.c;\n" \
"        float old_r = min(i.radius, min(i.size.x, i.size.y) * 0.5);\n" \
"        float2 old_d = abs(i.local - i.size * 0.5) - (i.size * 0.5 - old_r);\n" \
"        float old_sd = length(max(old_d, 0.0)) + min(max(old_d.x, old_d.y), 0.0) - old_r;\n" \
"        float old_aa = max(fwidth(old_sd), 0.0001);\n" \
"        return float4(i.c.rgb, i.c.a * (1.0 - smoothstep(-old_aa, old_aa, old_sd)));\n" \
"    }\n" \
"    if (i.border_width <= 0.0 && (i.border_flags & 2u) == 0u) return 0;\n" \
"    float r = min(i.radius, min(i.size.x, i.size.y) * 0.5);\n" \
"    float2 d = abs(i.local - i.size * 0.5) - (i.size * 0.5 - r);\n" \
"    float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;\n" \
"    float aa = max(fwidth(sd), 0.0001);\n" \
"    if (i.border_width <= 0.0) return float4(i.c.rgb, i.c.a * (1.0 - smoothstep(-aa, aa, sd)));\n" \
"    float width = min(i.border_width, min(i.size.x, i.size.y) * 0.5);\n" \
"    float coverage = 1.0 - smoothstep(-aa, aa, sd);\n" \
"    float border_coverage = smoothstep(-width - aa, -width + aa, sd);\n" \
"    float4 fill_color = (i.border_flags & 2u) ? i.c : float4(i.border_color.rgb, 0.0);\n" \
"    float4 color = lerp(fill_color, i.border_color, border_coverage);\n" \
"    color.a *= coverage;\n" \
"    return color;\n" \
"#endif\n" \
"}\n"

static const char HLSL_RECT_RGBA8[] =
HLSL_MATERIAL_FIELDS
"struct R { float4 p; uint c; };\n"
"struct B { float width; float4 color; uint flags; };\n"
"StructuredBuffer<R> I : register(t0);\n"
"StructuredBuffer<uint> O : register(t1);\n"
"StructuredBuffer<float> Radii : register(t2);\n"
"StructuredBuffer<B> Styles : register(t3);\n"
"cbuffer S : register(b0) { float2 s; uint hasStyles; uint base_instance; float4 camXY; float2 camT; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float4 c : COLOR0; float2 local : TEXCOORD0; float2 size : TEXCOORD1; nointerpolation float radius : TEXCOORD2; nointerpolation float border_width : TEXCOORD3; nointerpolation float4 border_color : COLOR1; nointerpolation uint border_flags : TEXCOORD4; };\n"
"V VSMain(uint v : SV_VertexID, uint i : SV_InstanceID)\n"
"{\n"
"    uint slot = O[base_instance + i]; R q = I[slot];\n"
"    B style; style.width = 0.0; style.color = 0.0; style.flags = 0u;\n"
"    if (hasStyles != 0u) style = Styles[slot];\n"
"    float2 u = float2(v & 1, v >> 1);\n"
"    float angle = float((style.flags >> 2u) & 4095u) * (6.28318530718 / 4096.0);\n"
"    float cs = cos(angle), sn = sin(angle);\n"
"    float2 half_sz = 0.5 * q.p.zw;\n"
"    V o; MATERIAL_SET(o, (style.flags >> 16u) & 1u)\n"
"#ifndef RECT_OPAQUE_NO_AA\n"
"    if (q.p.z <= 0.0 || q.p.w <= 0.0) { o.p = float4(2, 2, 2, 1); o.c = 0; o.local = 0; o.size = 0; o.radius = 0; o.border_width = 0; o.border_color = 0; o.border_flags = 0; return o; }\n"
"    float cam_scale = (((style.flags >> 17u) & 1u) == 0u) ? max(length(camXY.xy), 1e-4) : 1.0;\n"
"    float pad = 1.0 / cam_scale;\n"
"    float2 local = (u * 2.0 - 1.0) * (half_sz + pad);\n"
"    o.local = local + half_sz;\n"
"#else\n"
"    float2 local = (u - 0.5) * q.p.zw;\n"
"    o.local = u * q.p.zw;\n"
"#endif\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 wp = q.p.xy + half_sz + rotated;\n"
"    if (((style.flags >> 17u) & 1u) == 0u) wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;\n"
"    float2 p = wp / s * float2(2, -2) + float2(-1, 1);\n"
"    uint c = q.c;\n"
"    o.p = float4(p, 0, 1);\n"
"    o.c = float4(c & 255u, (c >> 8) & 255u, (c >> 16) & 255u, c >> 24) / 255.0;\n"
"    o.size = q.p.zw; o.radius = Radii[slot];\n"
"    o.border_width = style.width; o.border_color = style.color; o.border_flags = style.flags;\n"
"    return o;\n"
"}\n"
HLSL_RECT_ROUNDED_PIXEL
HLSL_MATERIAL_PIXEL("PSRect");

static const char HLSL_RECT_RGBA32[] =
HLSL_MATERIAL_FIELDS
"struct R { float4 p; float4 c; };\n"
"struct B { float width; float4 color; uint flags; };\n"
"StructuredBuffer<R> I : register(t0);\n"
"StructuredBuffer<uint> O : register(t1);\n"
"StructuredBuffer<float> Radii : register(t2);\n"
"StructuredBuffer<B> Styles : register(t3);\n"
"cbuffer S : register(b0) { float2 s; uint hasStyles; uint base_instance; float4 camXY; float2 camT; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float4 c : COLOR0; float2 local : TEXCOORD0; float2 size : TEXCOORD1; nointerpolation float radius : TEXCOORD2; nointerpolation float border_width : TEXCOORD3; nointerpolation float4 border_color : COLOR1; nointerpolation uint border_flags : TEXCOORD4; };\n"
"V VSMain(uint v : SV_VertexID, uint i : SV_InstanceID)\n"
"{\n"
"    uint slot = O[base_instance + i]; R q = I[slot];\n"
"    B style; style.width = 0.0; style.color = 0.0; style.flags = 0u;\n"
"    if (hasStyles != 0u) style = Styles[slot];\n"
"    float2 u = float2(v & 1, v >> 1);\n"
"    float angle = float((style.flags >> 2u) & 4095u) * (6.28318530718 / 4096.0);\n"
"    float cs = cos(angle), sn = sin(angle);\n"
"    float2 half_sz = 0.5 * q.p.zw;\n"
"    V o; MATERIAL_SET(o, (style.flags >> 16u) & 1u)\n"
"#ifndef RECT_OPAQUE_NO_AA\n"
"    if (q.p.z <= 0.0 || q.p.w <= 0.0) { o.p = float4(2, 2, 2, 1); o.c = 0; o.local = 0; o.size = 0; o.radius = 0; o.border_width = 0; o.border_color = 0; o.border_flags = 0; return o; }\n"
"    float cam_scale = (((style.flags >> 17u) & 1u) == 0u) ? max(length(camXY.xy), 1e-4) : 1.0;\n"
"    float pad = 1.0 / cam_scale;\n"
"    float2 local = (u * 2.0 - 1.0) * (half_sz + pad);\n"
"    o.local = local + half_sz;\n"
"#else\n"
"    float2 local = (u - 0.5) * q.p.zw;\n"
"    o.local = u * q.p.zw;\n"
"#endif\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 wp = q.p.xy + half_sz + rotated;\n"
"    if (((style.flags >> 17u) & 1u) == 0u) wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;\n"
"    float2 p = wp / s * float2(2, -2) + float2(-1, 1);\n"
"    o.p = float4(p, 0, 1); o.c = q.c; o.size = q.p.zw; o.radius = Radii[slot];\n"
"    o.border_width = style.width; o.border_color = style.color; o.border_flags = style.flags; return o;\n"
"}\n"
HLSL_RECT_ROUNDED_PIXEL
HLSL_MATERIAL_PIXEL("PSRect");

static const char HLSL_RECT_XY_RGBA8[] =
HLSL_MATERIAL_FIELDS
"struct R { float2 p; uint c; };\n"
"struct B { float width; float4 color; uint flags; };\n"
"StructuredBuffer<R> I : register(t0);\n"
"StructuredBuffer<uint> O : register(t1);\n"
"StructuredBuffer<float> Radii : register(t2);\n"
"StructuredBuffer<B> Styles : register(t3);\n"
"cbuffer S : register(b0) { float2 s; float2 z; uint hasStyles; uint base_instance; float2 camT; float2 camX; float2 camY; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float4 c : COLOR0; float2 local : TEXCOORD0; float2 size : TEXCOORD1; nointerpolation float radius : TEXCOORD2; nointerpolation float border_width : TEXCOORD3; nointerpolation float4 border_color : COLOR1; nointerpolation uint border_flags : TEXCOORD4; };\n"
"V VSMain(uint v : SV_VertexID, uint i : SV_InstanceID)\n"
"{\n"
"    uint slot = O[base_instance + i]; R q = I[slot];\n"
"    B style; style.width = 0.0; style.color = 0.0; style.flags = 0u;\n"
"    if (hasStyles != 0u) style = Styles[slot];\n"
"    float2 u = float2(v & 1, v >> 1);\n"
"    float angle = float((style.flags >> 2u) & 4095u) * (6.28318530718 / 4096.0);\n"
"    float cs = cos(angle), sn = sin(angle);\n"
"    float2 half_sz = 0.5 * z;\n"
"    V o; MATERIAL_SET(o, (style.flags >> 16u) & 1u)\n"
"#ifndef RECT_OPAQUE_NO_AA\n"
"    if (z.x <= 0.0 || z.y <= 0.0) { o.p = float4(2, 2, 2, 1); o.c = 0; o.local = 0; o.size = 0; o.radius = 0; o.border_width = 0; o.border_color = 0; o.border_flags = 0; return o; }\n"
"    float cam_scale = (((style.flags >> 17u) & 1u) == 0u) ? max(length(camX), 1e-4) : 1.0;\n"
"    float pad = 1.0 / cam_scale;\n"
"    float2 local = (u * 2.0 - 1.0) * (half_sz + pad);\n"
"    o.local = local + half_sz;\n"
"#else\n"
"    float2 local = (u - 0.5) * z;\n"
"    o.local = u * z;\n"
"#endif\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 wp = q.p + half_sz + rotated;\n"
"    if (((style.flags >> 17u) & 1u) == 0u) wp = wp.x * camX + wp.y * camY + camT;\n"
"    float2 p = wp / s * float2(2, -2) + float2(-1, 1);\n"
"    uint c = q.c;\n"
"    o.p = float4(p, 0, 1);\n"
"    o.c = float4(c & 255u, (c >> 8) & 255u, (c >> 16) & 255u, c >> 24) / 255.0;\n"
"    o.size = z; o.radius = Radii[slot];\n"
"    o.border_width = style.width; o.border_color = style.color; o.border_flags = style.flags;\n"
"    return o;\n"
"}\n"
HLSL_RECT_ROUNDED_PIXEL
HLSL_MATERIAL_PIXEL("PSRect");

#define HLSL_RECT_EXTRUDE_SHARED(STRUCT_DEF, POS_EXPR, SIZE_EXPR, COL_EXPR, CAM_CBUF, CAM_XF, CAM_SCALE_EXPR) \
HLSL_MATERIAL_FIELDS \
STRUCT_DEF \
"struct B { float width; float4 color; uint flags; };\n" \
"struct E { float height; float lean_x; float shade_front; float shade_side; float bevel; float pad; };\n" \
"StructuredBuffer<R> I : register(t0);\n" \
"StructuredBuffer<uint> O : register(t1);\n" \
"StructuredBuffer<float> Radii : register(t2);\n" \
"StructuredBuffer<B> Styles : register(t3);\n" \
"StructuredBuffer<E> Extrudes : register(t4);\n" \
CAM_CBUF \
"struct V { MATERIAL_FIELD float4 p : SV_Position; float4 c : COLOR0; float2 local : TEXCOORD0; float2 size : TEXCOORD1; nointerpolation float radius : TEXCOORD2; nointerpolation float border_width : TEXCOORD3; nointerpolation float4 border_color : COLOR1; nointerpolation uint border_flags : TEXCOORD4; nointerpolation float4 ex : TEXCOORD5; nointerpolation float face : TEXCOORD6; nointerpolation float4 ex2 : TEXCOORD8; };\n" \
"float2 RotCorner(float2 ctr, float hx, float hy, float cs, float sn) {\n" \
"    return ctr + float2(hx * cs - hy * sn, hx * sn + hy * cs); }\n" \
"float SdRoundBox(float2 p, float2 b, float r) {\n" \
"    float2 q = abs(p) - b;\n" \
"    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }\n" \
"float2 GradRoundBox(float2 p, float2 b, float r) {\n" \
"    float2 q = abs(p) - b;\n" \
"    float2 g = (q.x > 0.0 || q.y > 0.0) ? normalize(max(q, 0.0)) : ((q.x > q.y) ? float2(1.0, 0.0) : float2(0.0, 1.0));\n" \
"    return g * float2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0); }\n" \
"void RayHitAabb(float2 o, float2 d, float2 h, inout float best_t, inout float2 best_n) {\n" \
"    float2 rd = -d;\n" \
"    float tx0 = -1e20, tx1 = 1e20, ty0 = -1e20, ty1 = 1e20;\n" \
"    float nxs = 0.0, nys = 0.0;\n" \
"    if (abs(rd.x) < 1e-7) { if (abs(o.x) > h.x) return; }\n" \
"    else { float t1 = (-h.x - o.x) / rd.x; float t2 = (h.x - o.x) / rd.x; tx0 = min(t1, t2); tx1 = max(t1, t2); nxs = rd.x > 0.0 ? -1.0 : 1.0; }\n" \
"    if (abs(rd.y) < 1e-7) { if (abs(o.y) > h.y) return; }\n" \
"    else { float t1 = (-h.y - o.y) / rd.y; float t2 = (h.y - o.y) / rd.y; ty0 = min(t1, t2); ty1 = max(t1, t2); nys = rd.y > 0.0 ? -1.0 : 1.0; }\n" \
"    float t_enter = max(tx0, ty0); float t_exit = min(tx1, ty1);\n" \
"    if (t_enter <= t_exit && t_exit >= 0.0 && t_enter >= 0.0 && t_enter <= 1.0 && t_enter < best_t) {\n" \
"        best_t = t_enter;\n" \
"        best_n = (tx0 >= ty0) ? float2(nxs, 0.0) : float2(0.0, nys);\n" \
"    }\n" \
"}\n" \
"void RayHitCircle(float2 o, float2 d, float2 c, float r, inout float best_t, inout float2 best_n) {\n" \
"    if (r <= 0.0) return;\n" \
"    float2 rd = -d; float2 oc = o - c;\n" \
"    float a = dot(rd, rd); if (a < 1e-8) return;\n" \
"    float hb = dot(oc, rd); float cc = dot(oc, oc) - r * r;\n" \
"    float disc = hb * hb - a * cc; if (disc < 0.0) return;\n" \
"    float t0 = (-hb - sqrt(disc)) / a;\n" \
"    if (t0 >= 0.0 && t0 <= 1.0 && t0 < best_t) {\n" \
"        float2 hit = oc + t0 * rd;\n" \
"        float len_h = length(hit);\n" \
"        best_t = t0;\n" \
"        best_n = len_h > 1e-6 ? (hit / len_h) : float2(0.0, 1.0);\n" \
"    }\n" \
"}\n" \
"V VSMain(uint v : SV_VertexID, uint i : SV_InstanceID)\n" \
"{\n" \
"    uint slot = O[base_instance + i]; R q = I[slot]; E ex = Extrudes[slot];\n" \
"    B style; style.width = 0.0; style.color = 0.0; style.flags = 0u;\n" \
"    if (hasStyles != 0u) style = Styles[slot];\n" \
"    float angle = float((style.flags >> 2u) & 4095u) * (6.28318530718 / 4096.0);\n" \
"    float cs = cos(angle), sn = sin(angle);\n" \
"    float2 sz = " SIZE_EXPR "; float2 ctr = " POS_EXPR " + 0.5 * sz;\n" \
"    float2 b0 = RotCorner(ctr, -0.5 * sz.x, -0.5 * sz.y, cs, sn);\n" \
"    float2 b1 = RotCorner(ctr,  0.5 * sz.x, -0.5 * sz.y, cs, sn);\n" \
"    float2 b2 = RotCorner(ctr, -0.5 * sz.x,  0.5 * sz.y, cs, sn);\n" \
"    float2 b3 = RotCorner(ctr,  0.5 * sz.x,  0.5 * sz.y, cs, sn);\n" \
"    float2 delta = float2(ex.lean_x, -ex.height);\n" \
"    float2 t0 = b0 + delta, t1 = b1 + delta, t2 = b2 + delta, t3 = b3 + delta;\n" \
"    static const uint qmap[6] = { 0u, 1u, 2u, 2u, 1u, 3u };\n" \
"    uint face = v / 6u; uint k = qmap[v % 6u];\n" \
"    float2 u = float2(k & 1u, k >> 1u); float2 wp = 0.0;\n" \
"    float rad = Radii[slot];\n" \
"    bool rounded_ex = (rad > 0.0 && ex.height > 0.001);\n" \
"    bool skip = false;\n" \
"    float2 out_local = (face == 2u) ? (u * sz) : u;\n" \
"    float4 out_ex2 = float4(0.0, 0.0, cs, sn);\n" \
"    if (rounded_ex) {\n" \
"        skip = (face != 2u);\n" \
"        if (!skip) {\n" \
"            float2 top_ctr = ctr + delta;\n" \
"            float2 d_world = float2(-ex.lean_x, ex.height);\n" \
"            float2 d_loc = float2(d_world.x * cs + d_world.y * sn, -d_world.x * sn + d_world.y * cs);\n" \
"            float2 half_sz = 0.5 * sz;\n" \
"            float2 lp_min = float2(min(0.0, d_loc.x), min(0.0, d_loc.y)) - half_sz - 2.0;\n" \
"            float2 lp_max = float2(max(0.0, d_loc.x), max(0.0, d_loc.y)) + half_sz + 2.0;\n" \
"            float2 lp = lerp(lp_min, lp_max, u);\n" \
"            wp = top_ctr + float2(lp.x * cs - lp.y * sn, lp.x * sn + lp.y * cs);\n" \
"            out_local = lp + half_sz;\n" \
"            out_ex2 = float4(d_loc.x, d_loc.y, cs, sn);\n" \
"        }\n" \
"    } else {\n" \
"        skip = (face == 1u && ex.height <= 0.001) || (face == 0u && (ex.height <= 0.001 || abs(ex.lean_x) <= 0.001));\n" \
"        if (!skip) {\n" \
"            if (face == 2u && ex.height <= 0.001) {\n" \
"                if (sz.x <= 0.0 || sz.y <= 0.0) { skip = true; }\n" \
"                else {\n" \
"                    float cam_scale = (((style.flags >> 17u) & 1u) == 0u) ? max(" CAM_SCALE_EXPR ", 1e-4) : 1.0;\n" \
"                    float pad = 1.0 / cam_scale;\n" \
"                    float2 half_sz = 0.5 * sz;\n" \
"                    float2 local = (u * 2.0 - 1.0) * (half_sz + pad);\n" \
"                    wp = ctr + float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n" \
"                    out_local = local + half_sz;\n" \
"                }\n" \
"            } else if (face == 2u) wp = (k == 0u) ? t0 : ((k == 1u) ? t1 : ((k == 2u) ? t2 : t3));\n" \
"            else if (face == 1u) wp = (k == 0u) ? t2 : ((k == 1u) ? t3 : ((k == 2u) ? b2 : b3));\n" \
"            else if (ex.lean_x > 0.0) wp = (k == 0u) ? t0 : ((k == 1u) ? t2 : ((k == 2u) ? b0 : b2));\n" \
"            else wp = (k == 0u) ? t1 : ((k == 1u) ? t3 : ((k == 2u) ? b1 : b3));\n" \
"        }\n" \
"    }\n" \
"    if (((style.flags >> 17u) & 1u) == 0u) { " CAM_XF " }\n" \
"    float2 ndc = skip ? float2(2.0, 2.0) : (wp / s * float2(2, -2) + float2(-1, 1));\n" \
"    V o; MATERIAL_SET(o, (style.flags >> 16u) & 1u) o.p = float4(ndc, 0, 1);\n" \
"    o.c = " COL_EXPR ";\n" \
"    o.local = out_local; o.size = (face == 2u) ? sz : float2(1.0, 1.0);\n" \
"    o.radius = (face == 2u) ? rad : 0.0;\n" \
"    o.border_width = (face == 2u) ? style.width : 0.0;\n" \
"    o.border_color = style.color;\n" \
"    o.border_flags = (face == 2u) ? style.flags : (style.flags & ~1u);\n" \
"    o.ex = float4(ex.height, ex.shade_front, ex.shade_side, ex.bevel);\n" \
"    o.face = float(face);\n" \
"    o.ex2 = out_ex2;\n" \
"    return o;\n" \
"}\n" \
"float4 PSRectFromSdf(V i, float sd, float aa)\n" \
"{\n" \
"    if ((i.border_flags & 1u) == 0u) {\n" \
"        if (i.radius <= 0.0) return i.c;\n" \
"        return float4(i.c.rgb, i.c.a * (1.0 - smoothstep(-aa, aa, sd)));\n" \
"    }\n" \
"    if (i.border_width <= 0.0 && (i.border_flags & 2u) == 0u) return 0;\n" \
"    if (i.border_width <= 0.0) return float4(i.c.rgb, i.c.a * (1.0 - smoothstep(-aa, aa, sd)));\n" \
"    float width = min(i.border_width, min(i.size.x, i.size.y) * 0.5);\n" \
"    float coverage = 1.0 - smoothstep(-aa, aa, sd);\n" \
"    float border_coverage = smoothstep(-width - aa, -width + aa, sd);\n" \
"    float4 fill_color = (i.border_flags & 2u) ? i.c : float4(i.border_color.rgb, 0.0);\n" \
"    float4 color = lerp(fill_color, i.border_color, border_coverage);\n" \
"    color.a *= coverage;\n" \
"    return color;\n" \
"}\n" \
"float4 PSRectBase(V i)\n" \
"{\n" \
"    if (i.ex.x <= 0.001) {\n" \
"        if (i.size.x <= 0.0 || i.size.y <= 0.0) discard;\n" \
"        float2 px = max(float2(length(float2(ddx(i.local.x), ddy(i.local.x))), length(float2(ddx(i.local.y), ddy(i.local.y)))), float2(1e-4, 1e-4));\n" \
"        if ((i.border_flags & 1u) == 0u) {\n" \
"            if (i.radius <= 0.0) {\n" \
"                float2 lo = max(i.local - 0.5 * px, 0.0);\n" \
"                float2 hi = min(i.local + 0.5 * px, i.size);\n" \
"                float2 cov2 = max(hi - lo, 0.0) / px;\n" \
"                float cov = cov2.x * cov2.y;\n" \
"                if (cov <= 0.0) discard;\n" \
"                return float4(i.c.rgb, i.c.a * cov);\n" \
"            }\n" \
"            float old_r = min(i.radius, min(i.size.x, i.size.y) * 0.5);\n" \
"            float2 old_d = abs(i.local - i.size * 0.5) - (i.size * 0.5 - old_r);\n" \
"            float old_sd = length(max(old_d, 0.0)) + min(max(old_d.x, old_d.y), 0.0) - old_r;\n" \
"            float old_aa = max(length(float2(ddx(old_sd), ddy(old_sd))), 1e-4);\n" \
"            float old_cov = saturate(0.5 - old_sd / old_aa);\n" \
"            if (old_cov <= 0.0) discard;\n" \
"            return float4(i.c.rgb, i.c.a * old_cov);\n" \
"        }\n" \
"        if (i.border_width <= 0.0 && (i.border_flags & 2u) == 0u) discard;\n" \
"        if (i.border_width <= 0.0 && i.radius <= 0.0) {\n" \
"            float2 lo = max(i.local - 0.5 * px, 0.0);\n" \
"            float2 hi = min(i.local + 0.5 * px, i.size);\n" \
"            float2 cov2 = max(hi - lo, 0.0) / px;\n" \
"            float cov = cov2.x * cov2.y;\n" \
"            if (cov <= 0.0) discard;\n" \
"            return float4(i.c.rgb, i.c.a * cov);\n" \
"        }\n" \
"        float r0 = min(i.radius, min(i.size.x, i.size.y) * 0.5);\n" \
"        float2 d0 = abs(i.local - i.size * 0.5) - (i.size * 0.5 - r0);\n" \
"        float sd0 = length(max(d0, 0.0)) + min(max(d0.x, d0.y), 0.0) - r0;\n" \
"        float aa0 = max(length(float2(ddx(sd0), ddy(sd0))), 1e-4);\n" \
"        float cov0 = saturate(0.5 - sd0 / aa0);\n" \
"        if (cov0 <= 0.0) discard;\n" \
"        if (i.border_width <= 0.0) return float4(i.c.rgb, i.c.a * cov0);\n" \
"        float w0 = min(i.border_width, min(i.size.x, i.size.y) * 0.5);\n" \
"        float bc0 = saturate(0.5 + (sd0 + w0) / aa0);\n" \
"        float4 fc0 = (i.border_flags & 2u) ? i.c : float4(i.border_color.rgb, 0.0);\n" \
"        float4 c0 = lerp(fc0, i.border_color, bc0);\n" \
"        c0.a *= cov0;\n" \
"        if (c0.a <= 0.0) discard;\n" \
"        return c0;\n" \
"    }\n" \
"    if ((i.border_flags & 1u) == 0u) {\n" \
"        if (i.radius <= 0.0) return i.c;\n" \
"        float old_r = min(i.radius, min(i.size.x, i.size.y) * 0.5);\n" \
"        float2 old_d = abs(i.local - i.size * 0.5) - (i.size * 0.5 - old_r);\n" \
"        float old_sd = length(max(old_d, 0.0)) + min(max(old_d.x, old_d.y), 0.0) - old_r;\n" \
"        float old_aa = max(fwidth(old_sd), 0.0001);\n" \
"        return float4(i.c.rgb, i.c.a * (1.0 - smoothstep(-old_aa, old_aa, old_sd)));\n" \
"    }\n" \
"    if (i.border_width <= 0.0 && (i.border_flags & 2u) == 0u) return 0;\n" \
"    float r = min(i.radius, min(i.size.x, i.size.y) * 0.5);\n" \
"    float2 d = abs(i.local - i.size * 0.5) - (i.size * 0.5 - r);\n" \
"    float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;\n" \
"    float aa = max(fwidth(sd), 0.0001);\n" \
"    return PSRectFromSdf(i, sd, aa);\n" \
"}\n" \
"float4 PSRectColor(V i)\n" \
"{\n" \
"    if (i.face > 1.5 && i.radius > 0.0 && i.ex.x > 0.001) {\n" \
"        float2 h = 0.5 * i.size;\n" \
"        float r = min(i.radius, min(h.x, h.y));\n" \
"        float2 b = max(h - r, 0.0);\n" \
"        float2 P = i.local - h;\n" \
"        float2 D = i.ex2.xy;\n" \
"        float sd_top = SdRoundBox(P, b, r);\n" \
"        float sd_body = sd_top;\n" \
"        float t_min = 0.0;\n" \
"        float sd1 = SdRoundBox(P - D, b, r);\n" \
"        if (sd1 < sd_body) { sd_body = sd1; t_min = 1.0; }\n" \
"        if (abs(D.x) > 1e-5) {\n" \
"            float tx0 = saturate((P.x - b.x) / D.x); float s = SdRoundBox(P - tx0 * D, b, r); if (s < sd_body) { sd_body = s; t_min = tx0; }\n" \
"            float tx1 = saturate((P.x + b.x) / D.x); s = SdRoundBox(P - tx1 * D, b, r); if (s < sd_body) { sd_body = s; t_min = tx1; }\n" \
"        }\n" \
"        if (abs(D.y) > 1e-5) {\n" \
"            float ty0 = saturate((P.y - b.y) / D.y); float s = SdRoundBox(P - ty0 * D, b, r); if (s < sd_body) { sd_body = s; t_min = ty0; }\n" \
"            float ty1 = saturate((P.y + b.y) / D.y); s = SdRoundBox(P - ty1 * D, b, r); if (s < sd_body) { sd_body = s; t_min = ty1; }\n" \
"        }\n" \
"        float dd = dot(D, D);\n" \
"        if (dd > 1e-6) {\n" \
"            float inv_dd = 1.0 / dd;\n" \
"            float2 c0 = float2(-b.x, -b.y); float tc = saturate(dot(P - c0, D) * inv_dd); float s = SdRoundBox(P - tc * D, b, r); if (s < sd_body) { sd_body = s; t_min = tc; }\n" \
"            float2 c1 = float2( b.x, -b.y); tc = saturate(dot(P - c1, D) * inv_dd); s = SdRoundBox(P - tc * D, b, r); if (s < sd_body) { sd_body = s; t_min = tc; }\n" \
"            float2 c2 = float2(-b.x,  b.y); tc = saturate(dot(P - c2, D) * inv_dd); s = SdRoundBox(P - tc * D, b, r); if (s < sd_body) { sd_body = s; t_min = tc; }\n" \
"            float2 c3 = float2( b.x,  b.y); tc = saturate(dot(P - c3, D) * inv_dd); s = SdRoundBox(P - tc * D, b, r); if (s < sd_body) { sd_body = s; t_min = tc; }\n" \
"        }\n" \
"        float px_scale = max(length(float2(ddx(P.x), ddy(P.x))), length(float2(ddx(P.y), ddy(P.y))));\n" \
"        float aa = max(px_scale * 0.75, 0.0001);\n" \
"        float best_t = 2.0;\n" \
"        float2 best_n = GradRoundBox(P - t_min * D, b, r);\n" \
"        if (b.y > 0.0) RayHitAabb(P, D, float2(h.x, b.y), best_t, best_n);\n" \
"        if (b.x > 0.0) RayHitAabb(P, D, float2(b.x, h.y), best_t, best_n);\n" \
"        RayHitCircle(P, D, float2(-b.x, -b.y), r, best_t, best_n);\n" \
"        RayHitCircle(P, D, float2( b.x, -b.y), r, best_t, best_n);\n" \
"        RayHitCircle(P, D, float2(-b.x,  b.y), r, best_t, best_n);\n" \
"        RayHitCircle(P, D, float2( b.x,  b.y), r, best_t, best_n);\n" \
"        float t_hit = (best_t <= 1.0) ? best_t : t_min;\n" \
"        float2 n_loc = best_n;\n" \
"        float cs = i.ex2.z, sn = i.ex2.w;\n" \
"        float2 n_w = float2(n_loc.x * cs - n_loc.y * sn, n_loc.x * sn + n_loc.y * cs);\n" \
"        float wy2 = saturate(n_w.y * n_w.y);\n" \
"        float sh = lerp(i.ex.z, i.ex.y, wy2);\n" \
"        float ao = lerp(1.0, 0.76, saturate(t_hit));\n" \
"        bool hollow = ((i.border_flags & 1u) != 0u) && ((i.border_flags & 2u) == 0u);\n" \
"        float4 wall_base = hollow ? i.border_color : i.c;\n" \
"        float sd_wall = sd_body;\n" \
"        if (hollow) {\n" \
"            float bw = min(i.border_width, min(h.x, h.y));\n" \
"            float sd_max = max(sd_top, sd1);\n" \
"            sd_wall = max(sd_body, -(sd_max + bw));\n" \
"        }\n" \
"        float body_cov = 1.0 - smoothstep(-aa, aa, sd_wall);\n" \
"        float4 wall_col = float4(saturate(wall_base.rgb * sh * ao), wall_base.a * body_cov);\n" \
"        float4 top_col = PSRectFromSdf(i, sd_top, aa);\n" \
"        if (i.ex.w > 0.001) {\n" \
"            float ed = max(0.0, -sd_top);\n" \
"            if (ed < 1.8) {\n" \
"                float rim = (1.0 - ed / 1.8) * saturate(i.ex.w);\n" \
"                top_col.rgb = saturate(top_col.rgb * (1.0 + rim * 0.45) + rim * 0.42);\n" \
"            }\n" \
"        }\n" \
"        float a_top = top_col.a;\n" \
"        float a_wall = wall_col.a;\n" \
"        float out_a = a_top + a_wall * (1.0 - a_top);\n" \
"        float3 out_rgb = (out_a > 1e-5) ? ((top_col.rgb * a_top + wall_col.rgb * a_wall * (1.0 - a_top)) / out_a) : 0.0;\n" \
"        return float4(out_rgb, out_a);\n" \
"    }\n" \
"    float4 c = PSRectBase(i);\n" \
"    if (i.face > 1.5) {\n" \
"        if (i.ex.x > 0.001 && i.ex.w > 0.001) {\n" \
"            float ed = min(min(i.local.x, i.size.x - i.local.x), min(i.local.y, i.size.y - i.local.y));\n" \
"            if (ed < 1.8) {\n" \
"                float rim = (1.0 - ed / 1.8) * saturate(i.ex.w);\n" \
"                c.rgb = saturate(c.rgb * (1.0 + rim * 0.45) + rim * 0.42);\n" \
"            }\n" \
"        }\n" \
"    } else {\n" \
"        float sh = (i.face < 0.5) ? i.ex.z : i.ex.y;\n" \
"        float ao = lerp(1.0, 0.76, saturate(i.local.y));\n" \
"        c.rgb = saturate(c.rgb * sh * ao);\n" \
"    }\n" \
"    return c;\n" \
"}\n" \
HLSL_MATERIAL_PIXEL("PSRect")

static const char HLSL_RECT_EXTRUDE_RGBA8[] =
HLSL_RECT_EXTRUDE_SHARED(
    "struct R { float4 p; uint c; };\n",
    "q.p.xy", "q.p.zw",
    "float4(q.c & 255u, (q.c >> 8) & 255u, (q.c >> 16) & 255u, q.c >> 24) / 255.0",
    "cbuffer S : register(b0) { float2 s; uint hasStyles; uint base_instance; float4 camXY; float2 camT; };\n",
    "wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;",
    "length(camXY.xy)");

static const char HLSL_RECT_EXTRUDE_RGBA32[] =
HLSL_RECT_EXTRUDE_SHARED(
    "struct R { float4 p; float4 c; };\n",
    "q.p.xy", "q.p.zw",
    "q.c",
    "cbuffer S : register(b0) { float2 s; uint hasStyles; uint base_instance; float4 camXY; float2 camT; };\n",
    "wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;",
    "length(camXY.xy)");

static const char HLSL_RECT_EXTRUDE_XY_RGBA8[] =
HLSL_RECT_EXTRUDE_SHARED(
    "struct R { float2 p; uint c; };\n",
    "q.p", "z",
    "float4(q.c & 255u, (q.c >> 8) & 255u, (q.c >> 16) & 255u, q.c >> 24) / 255.0",
    "cbuffer S : register(b0) { float2 s; float2 z; uint hasStyles; uint base_instance; float2 camT; float2 camX; float2 camY; };\n",
    "wp = wp.x * camX + wp.y * camY + camT;",
    "length(camX)");

/* Percorso rapido: i dati arrivano dall'input assembler una volta per istanza,
   senza lookup StructuredBuffer per ciascuno dei quattro vertici. */
static const char HLSL_RECT_FAST[] =
HLSL_MATERIAL_FIELDS
"struct B { float width; float4 color; uint flags; };\n"
"StructuredBuffer<B> Styles : register(t0);\n"
"struct A { float4 p : POSITION; float4 c : COLOR; float radius : TEXCOORD1; };\n"
"cbuffer S : register(b0) { float2 s; uint hasStyles; uint fast_pad; float4 camXY; float2 camT; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float4 c : COLOR0; float2 local : TEXCOORD0; float2 size : TEXCOORD1; nointerpolation float radius : TEXCOORD2; nointerpolation float border_width : TEXCOORD3; nointerpolation float4 border_color : COLOR1; nointerpolation uint border_flags : TEXCOORD4; };\n"
"V VSFast(A q, uint v : SV_VertexID, uint inst : SV_InstanceID)\n"
"{\n"
"    B style; style.width = 0.0; style.color = 0.0; style.flags = 0u;\n"
"    if (hasStyles != 0u) style = Styles[inst];\n"
"    float2 u = float2(v & 1, v >> 1);\n"
"    float angle = float((style.flags >> 2u) & 4095u) * (6.28318530718 / 4096.0);\n"
"    float cs = cos(angle), sn = sin(angle);\n"
"    float2 half_sz = 0.5 * q.p.zw;\n"
"    V o; MATERIAL_SET(o, (style.flags >> 16u) & 1u)\n"
"#ifndef RECT_OPAQUE_NO_AA\n"
"    if (q.p.z <= 0.0 || q.p.w <= 0.0) { o.p = float4(2, 2, 2, 1); o.c = 0; o.local = 0; o.size = 0; o.radius = 0; o.border_width = 0; o.border_color = 0; o.border_flags = 0; return o; }\n"
"    float cam_scale = (((style.flags >> 17u) & 1u) == 0u) ? max(length(camXY.xy), 1e-4) : 1.0;\n"
"    float pad = 1.0 / cam_scale;\n"
"    float2 local = (u * 2.0 - 1.0) * (half_sz + pad);\n"
"    o.local = local + half_sz;\n"
"#else\n"
"    float2 local = (u - 0.5) * q.p.zw;\n"
"    o.local = u * q.p.zw;\n"
"#endif\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 wp = q.p.xy + half_sz + rotated;\n"
"    if (((style.flags >> 17u) & 1u) == 0u) wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;\n"
"    float2 p = wp / s * float2(2, -2) + float2(-1, 1);\n"
"    o.p = float4(p, 0, 1); o.c = q.c; o.size = q.p.zw; o.radius = q.radius;\n"
"    o.border_width = style.width; o.border_color = style.color; o.border_flags = style.flags; return o;\n"
"}\n"
HLSL_RECT_ROUNDED_PIXEL
HLSL_MATERIAL_PIXEL("PSRect");

static const char HLSL_RECT_FAST_XY[] =
HLSL_MATERIAL_FIELDS
"struct B { float width; float4 color; uint flags; };\n"
"StructuredBuffer<B> Styles : register(t0);\n"
"struct A { float2 p : POSITION; float4 c : COLOR; float radius : TEXCOORD1; };\n"
"cbuffer S : register(b0) { float2 s; float2 z; uint hasStyles; uint fast_pad; float2 camT; float2 camX; float2 camY; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float4 c : COLOR0; float2 local : TEXCOORD0; float2 size : TEXCOORD1; nointerpolation float radius : TEXCOORD2; nointerpolation float border_width : TEXCOORD3; nointerpolation float4 border_color : COLOR1; nointerpolation uint border_flags : TEXCOORD4; };\n"
"V VSFast(A q, uint v : SV_VertexID, uint inst : SV_InstanceID)\n"
"{\n"
"    B style; style.width = 0.0; style.color = 0.0; style.flags = 0u;\n"
"    if (hasStyles != 0u) style = Styles[inst];\n"
"    float2 u = float2(v & 1, v >> 1);\n"
"    float angle = float((style.flags >> 2u) & 4095u) * (6.28318530718 / 4096.0);\n"
"    float cs = cos(angle), sn = sin(angle);\n"
"    float2 half_sz = 0.5 * z;\n"
"    V o; MATERIAL_SET(o, (style.flags >> 16u) & 1u)\n"
"#ifndef RECT_OPAQUE_NO_AA\n"
"    if (z.x <= 0.0 || z.y <= 0.0) { o.p = float4(2, 2, 2, 1); o.c = 0; o.local = 0; o.size = 0; o.radius = 0; o.border_width = 0; o.border_color = 0; o.border_flags = 0; return o; }\n"
"    float cam_scale = (((style.flags >> 17u) & 1u) == 0u) ? max(length(camX), 1e-4) : 1.0;\n"
"    float pad = 1.0 / cam_scale;\n"
"    float2 local = (u * 2.0 - 1.0) * (half_sz + pad);\n"
"    o.local = local + half_sz;\n"
"#else\n"
"    float2 local = (u - 0.5) * z;\n"
"    o.local = u * z;\n"
"#endif\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 wp = q.p + half_sz + rotated;\n"
"    if (((style.flags >> 17u) & 1u) == 0u) wp = wp.x * camX + wp.y * camY + camT;\n"
"    float2 p = wp / s * float2(2, -2) + float2(-1, 1);\n"
"    o.p = float4(p, 0, 1); o.c = q.c; o.size = z; o.radius = q.radius;\n"
"    o.border_width = style.width; o.border_color = style.color; o.border_flags = style.flags; return o;\n"
"}\n"
HLSL_RECT_ROUNDED_PIXEL
HLSL_MATERIAL_PIXEL("PSRect");

/* Layout SoA GPU: tre stream per istanza, X[], Y[], RGBA8[].
   Evita l'interleave CPU dei record e permette memcpy sequenziali per X/Y. */
static const char HLSL_RECT_FAST_XY_SOA[] =
HLSL_MATERIAL_FIELDS
"struct B { float width; float4 color; uint flags; };\n"
"StructuredBuffer<B> Styles : register(t0);\n"
"struct A { float x : POSITION; float y : TEXCOORD0; float4 c : COLOR; float radius : TEXCOORD1; };\n"
"cbuffer S : register(b0) { float2 s; float2 z; uint hasStyles; uint fast_pad; float2 camT; float2 camX; float2 camY; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float4 c : COLOR0; float2 local : TEXCOORD0; float2 size : TEXCOORD1; nointerpolation float radius : TEXCOORD2; nointerpolation float border_width : TEXCOORD3; nointerpolation float4 border_color : COLOR1; nointerpolation uint border_flags : TEXCOORD4; };\n"
"V VSFast(A q, uint v : SV_VertexID, uint inst : SV_InstanceID)\n"
"{\n"
"    B style; style.width = 0.0; style.color = 0.0; style.flags = 0u;\n"
"    if (hasStyles != 0u) style = Styles[inst];\n"
"    float2 u = float2(v & 1, v >> 1);\n"
"    float angle = float((style.flags >> 2u) & 4095u) * (6.28318530718 / 4096.0);\n"
"    float cs = cos(angle), sn = sin(angle);\n"
"    float2 half_sz = 0.5 * z;\n"
"    V o; MATERIAL_SET(o, (style.flags >> 16u) & 1u)\n"
"#ifndef RECT_OPAQUE_NO_AA\n"
"    if (z.x <= 0.0 || z.y <= 0.0) { o.p = float4(2, 2, 2, 1); o.c = 0; o.local = 0; o.size = 0; o.radius = 0; o.border_width = 0; o.border_color = 0; o.border_flags = 0; return o; }\n"
"    float cam_scale = (((style.flags >> 17u) & 1u) == 0u) ? max(length(camX), 1e-4) : 1.0;\n"
"    float pad = 1.0 / cam_scale;\n"
"    float2 local = (u * 2.0 - 1.0) * (half_sz + pad);\n"
"    o.local = local + half_sz;\n"
"#else\n"
"    float2 local = (u - 0.5) * z;\n"
"    o.local = u * z;\n"
"#endif\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 wp = float2(q.x, q.y) + half_sz + rotated;\n"
"    if (((style.flags >> 17u) & 1u) == 0u) wp = wp.x * camX + wp.y * camY + camT;\n"
"    float2 p = wp / s * float2(2, -2) + float2(-1, 1);\n"
"    o.p = float4(p, 0, 1); o.c = q.c; o.size = z; o.radius = q.radius;\n"
"    o.border_width = style.width; o.border_color = style.color; o.border_flags = style.flags; return o;\n"
"}\n"
HLSL_RECT_ROUNDED_PIXEL
HLSL_MATERIAL_PIXEL("PSRect");

/* Palette indicizzata: i colori non vengono espansi per istanza nella CPU.
   Il buffer StructuredBuffer contiene al massimo 256 float4 e l'indice e'
   SV_InstanceID % palette_count, valido per il batch denso in ordine identita'. */
static const char HLSL_RECT_FAST_XY_PALETTE[] =
HLSL_MATERIAL_FIELDS
"struct B { float width; float4 color; uint flags; };\n"
"StructuredBuffer<uint> Palette : register(t0);\n"
"StructuredBuffer<B> Styles : register(t1);\n"
"cbuffer S : register(b0) { float2 s; float2 z; uint palette_count; uint hasStyles; float2 camT; float4 camXY; };\n"
"struct A { float x : POSITION; float y : TEXCOORD0; float radius : TEXCOORD1; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float4 c : COLOR0; float2 local : TEXCOORD0; float2 size : TEXCOORD1; nointerpolation float radius : TEXCOORD2; nointerpolation float border_width : TEXCOORD3; nointerpolation float4 border_color : COLOR1; nointerpolation uint border_flags : TEXCOORD4; };\n"
"V VSFast(A q, uint v : SV_VertexID, uint inst : SV_InstanceID)\n"
"{\n"
"    B style; style.width = 0.0; style.color = 0.0; style.flags = 0u;\n"
"    if (hasStyles != 0u) style = Styles[inst];\n"
"    float2 u = float2(v & 1, v >> 1);\n"
"    float angle = float((style.flags >> 2u) & 4095u) * (6.28318530718 / 4096.0);\n"
"    float cs = cos(angle), sn = sin(angle);\n"
"    float2 half_sz = 0.5 * z;\n"
"    V o; MATERIAL_SET(o, (style.flags >> 16u) & 1u)\n"
"#ifndef RECT_OPAQUE_NO_AA\n"
"    if (z.x <= 0.0 || z.y <= 0.0) { o.p = float4(2, 2, 2, 1); o.c = 0; o.local = 0; o.size = 0; o.radius = 0; o.border_width = 0; o.border_color = 0; o.border_flags = 0; return o; }\n"
"    float cam_scale = (((style.flags >> 17u) & 1u) == 0u) ? max(length(camXY.xy), 1e-4) : 1.0;\n"
"    float pad = 1.0 / cam_scale;\n"
"    float2 local = (u * 2.0 - 1.0) * (half_sz + pad);\n"
"    o.local = local + half_sz;\n"
"#else\n"
"    float2 local = (u - 0.5) * z;\n"
"    o.local = u * z;\n"
"#endif\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 wp = float2(q.x, q.y) + half_sz + rotated;\n"
"    if (((style.flags >> 17u) & 1u) == 0u) wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;\n"
"    float2 p = wp / s * float2(2, -2) + float2(-1, 1);\n"
"    uint c = Palette[inst % palette_count];\n"
"    o.p = float4(p, 0, 1); o.c = float4(c & 255u, (c >> 8u) & 255u, (c >> 16u) & 255u, (c >> 24u) & 255u) * (1.0 / 255.0); o.size = z; o.radius = q.radius;\n"
"    o.border_width = style.width; o.border_color = style.color; o.border_flags = style.flags; return o;\n"
"}\n"
HLSL_RECT_ROUNDED_PIXEL
HLSL_MATERIAL_PIXEL("PSRect");

/* MAX procedurale: nessun vertex buffer per istanza. SV_InstanceID ricava
   griglia e indice palette; la CPU aggiorna soltanto due offset globali. */
static const char HLSL_RECT_PROCEDURAL_GRID[] =
HLSL_MATERIAL_FIELDS
"StructuredBuffer<uint> Palette : register(t0);\n"
"cbuffer S : register(b0) { float2 viewport; float2 rect_size; uint palette_count; uint cols; float2 origin; float2 offset; float2 camPad; float4 camXY; float2 camT; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; nointerpolation uint color : COLOR0; };\n"
"V VSFast(uint v : SV_VertexID, uint inst : SV_InstanceID)\n"
"{\n"
"    uint row = inst / cols;\n"
"    uint col = inst - row * cols;\n"
"    float2 corner = float2(v & 1u, v >> 1u);\n"
"    float2 edge = origin + (float2((float)col, (float)row) + corner) * rect_size + offset;\n"
"    edge = edge.x * camXY.xy + edge.y * camXY.zw + camT;\n"
"    float2 pixel = edge / viewport * float2(2.0, -2.0) + float2(-1.0, 1.0);\n"
"    uint palette_index = inst % palette_count;\n"
"    V o; MATERIAL_SET(o, 0) o.p = float4(pixel, 0, 1); o.color = Palette[palette_index]; return o;\n"
"}\n"
"float4 PSRectColor(V i) { uint c = i.color; return float4(c & 255u, (c >> 8u) & 255u, (c >> 16u) & 255u, (c >> 24u) & 255u) * (1.0 / 255.0); }\n"
HLSL_MATERIAL_PIXEL("PSRect");

static DX *GetContext(void)
{
    return (DX *)InterlockedCompareExchangePointer((PVOID volatile *)&g_dx, NULL, NULL);
}

/* Movimento in Text: lock presi sempre dopo quello di Rect (mai al contrario),
   e Text non chiama mai il renderer con il proprio lock acquisito. */
static int TextHasMotion(const DX *d)
{
    int moving;
    EnterCriticalSection(&d->tx->lock);
    moving = d->tx->moving_count != 0u;
    LeaveCriticalSection(&d->tx->lock);
    return moving;
}

static void TextSetClock(DX *d, LARGE_INTEGER now)
{
    EnterCriticalSection(&d->tx->lock);
    d->tx->motion_last_counter = now;
    LeaveCriticalSection(&d->tx->lock);
}

static int SpriteHasMotion(const DX *d)
{
    int moving;
    EnterCriticalSection(&d->sp->lock);
    moving = d->sp->moving_count != 0u;
    LeaveCriticalSection(&d->sp->lock);
    return moving;
}

static void SpriteSetClock(DX *d, LARGE_INTEGER now)
{
    EnterCriticalSection(&d->sp->lock);
    d->sp->motion_last_counter = now;
    LeaveCriticalSection(&d->sp->lock);
}

static int LineHasMotion(const DX *d)
{
    int moving;
    if (!d->ln) return 0;
    EnterCriticalSection(&d->ln->lock);
    moving = d->ln->moving_count != 0u;
    LeaveCriticalSection(&d->ln->lock);
    return moving;
}

static void LineSetClock(DX *d, LARGE_INTEGER now)
{
    if (!d->ln) return;
    EnterCriticalSection(&d->ln->lock);
    d->ln->motion_last_counter = now;
    LeaveCriticalSection(&d->ln->lock);
}

static void SetLastHRESULT(DX *d, HRESULT hr)
{
    if (d) InterlockedExchange(&d->last_hresult, (LONG)hr);
    InterlockedExchange(&g_last_hresult, (LONG)hr);
}

static HRESULT GetLastHRESULT(const DX *d)
{
    if (!d) return E_FAIL;
    return (HRESULT)InterlockedCompareExchange((volatile LONG *)&d->last_hresult, 0, 0);
}

static int WaitFence(DX *d, UINT64 value)
{
    UINT64 completed;
    if (!value) return 1;
    completed = ID3D12Fence_GetCompletedValue(d->fence);
    if (completed == UINT64_MAX) {
        SetLastHRESULT(d, ID3D12Device_GetDeviceRemovedReason(d->device));
        return 0;
    }
    if (completed >= value) return 1;

    /* Attesa attiva breve: evita la latenza dello scheduler sui frame piccoli. */
    {
        static volatile LONGLONG qpc_freq = 0;
        LONGLONG freq = qpc_freq;
        LARGE_INTEGER t0, t;
        LONGLONG limit;
        UINT32 spin = 0u;
        if (!freq) {
            LARGE_INTEGER f;
            if (!QueryPerformanceFrequency(&f) || f.QuadPart <= 0) f.QuadPart = 10000000;
            freq = f.QuadPart;
            qpc_freq = freq;
        }
        limit = freq * FENCE_SPIN_US / 1000000;
        QueryPerformanceCounter(&t0);
        for (;;) {
            completed = ID3D12Fence_GetCompletedValue(d->fence);
            if (completed == UINT64_MAX) {
                SetLastHRESULT(d, ID3D12Device_GetDeviceRemovedReason(d->device));
                return 0;
            }
            if (completed >= value) return 1;
            YieldProcessor();
            if ((++spin & 31u) == 0u) {
                QueryPerformanceCounter(&t);
                if (t.QuadPart - t0.QuadPart >= limit) break;
            }
        }
    }

    /* L'attesa INFINITE su fence_event bloccava il thread Win32: WM_CLOSE e
       WM_DESTROY restavano in coda finche' la GPU non segnalava il fence.
       Durante Dx12Loop si attende fence + messaggi; fuori dal loop resta il
       percorso semplice. Il timeout controlla periodicamente anche il device. */
    if (GetCurrentThreadId() == d->window_thread &&
        InterlockedCompareExchange(&d->loop_running, 0, 0) != 0) {
        HRESULT hr;
        ResetEvent(d->fence_event);
        hr = ID3D12Fence_SetEventOnCompletion(d->fence, value, d->fence_event);
        if (FAILED(hr)) {
            SetLastHRESULT(d, hr);
            return 0;
        }

        InterlockedExchange(&d->fence_wait_active, 1);
        for (;;) {
            DWORD wait_result;
            completed = ID3D12Fence_GetCompletedValue(d->fence);
            if (completed == UINT64_MAX) {
                HRESULT removed = ID3D12Device_GetDeviceRemovedReason(d->device);
                SetLastHRESULT(d, FAILED(removed) ? removed : DXGI_ERROR_DEVICE_REMOVED);
                InterlockedExchange(&d->fence_wait_active, 0);
                return 0;
            }
            if (completed >= value) {
                InterlockedExchange(&d->fence_wait_active, 0);
                return 1;
            }
            if (InterlockedCompareExchange(&d->quit_requested, 0, 0) != 0) {
                InterlockedExchange(&d->fence_wait_active, 0);
                return 0;
            }

            wait_result = MsgWaitForMultipleObjectsEx(
                1, &d->fence_event, 8u, QS_ALLINPUT, MWMO_INPUTAVAILABLE);
            if (wait_result == WAIT_OBJECT_0)
                continue; /* wake-up: ricontrolla il valore effettivo del fence */
            if (wait_result == WAIT_OBJECT_0 + 1u) {
                if (!PumpWindowMessages(d)) {
                    InterlockedExchange(&d->fence_wait_active, 0);
                    return 0;
                }
                continue;
            }
            if (wait_result == WAIT_TIMEOUT)
                continue;
            if (wait_result == WAIT_FAILED) {
                SetLastHRESULT(d, HRESULT_FROM_WIN32(GetLastError()));
                InterlockedExchange(&d->fence_wait_active, 0);
                return 0;
            }
            SetLastHRESULT(d, E_FAIL);
            InterlockedExchange(&d->fence_wait_active, 0);
            return 0;
        }
    }

    {
        HRESULT hr;
        ResetEvent(d->fence_event);
        hr = ID3D12Fence_SetEventOnCompletion(d->fence, value, d->fence_event);
        if (FAILED(hr)) {
            SetLastHRESULT(d, hr);
            return 0;
        }
    }
    for (;;) {
        DWORD wait_result;
        completed = ID3D12Fence_GetCompletedValue(d->fence);
        if (completed == UINT64_MAX) {
            HRESULT removed = ID3D12Device_GetDeviceRemovedReason(d->device);
            SetLastHRESULT(d, FAILED(removed) ? removed : DXGI_ERROR_DEVICE_REMOVED);
            return 0;
        }
        if (completed >= value) return 1;
        wait_result = WaitForSingleObject(d->fence_event, 8u);
        if (wait_result == WAIT_OBJECT_0 || wait_result == WAIT_TIMEOUT)
            continue;
        SetLastHRESULT(d, HRESULT_FROM_WIN32(GetLastError()));
        return 0;
    }
}

static int WaitAll(DX *d)
{
    return WaitFence(d, d->next_fence);
}

/* Timer CPU usato solo con il profiler esplicitamente attivo. I getter
   restituiscono nanosecondi; il percorso normale non esegue QueryPerformanceCounter. */
static UINT64 ProfileCounter(void)
{
    LARGE_INTEGER qpc;
    QueryPerformanceCounter(&qpc);
    return (UINT64)qpc.QuadPart;
}

static UINT64 ProfileTicksToNs(const DX *d, UINT64 ticks)
{
    long double ns;
    if (!d || !d->profile_qpc_frequency) return 0u;
    ns = (long double)ticks * 1000000000.0L /
         (long double)d->profile_qpc_frequency;
    return ns >= (long double)UINT64_MAX ? UINT64_MAX : (UINT64)ns;
}

static void CameraUpdateSharedSnapshot(const DX *d)
{
    AcquireSRWLockExclusive(&g_cam_snap_lock);
    if (d && GetContext() == d) {
        g_cam_snap_win = d->win;
        memcpy(g_cam_snap_inv, d->cam_inv, sizeof(g_cam_snap_inv));
        g_cam_snap_eff_x = d->cam_x + d->cam_shake_cur_x;
        g_cam_snap_eff_y = d->cam_y + d->cam_shake_cur_y;
        g_cam_snap_zoom = (isfinite(d->cam_zoom) && d->cam_zoom > 0.0f) ? d->cam_zoom : 1.0f;
        g_cam_snap_rot = d->cam_rotation;
        g_cam_snap_vw = d->viewport_size[0] > 0.0f ? d->viewport_size[0] : (float)(d->width ? d->width : 1u);
        g_cam_snap_vh = d->viewport_size[1] > 0.0f ? d->viewport_size[1] : (float)(d->height ? d->height : 1u);
        if (d->cam_parallax_count && d->cam_parallax) {
            if (d->cam_parallax_count > g_cam_snap_parallax_cap) {
                UINT32 ncap = g_cam_snap_parallax_cap ? g_cam_snap_parallax_cap : 8u;
                while (ncap < d->cam_parallax_count) {
                    if (ncap > UINT32_MAX / 2u) { ncap = d->cam_parallax_count; break; }
                    ncap *= 2u;
                }
                PbeParallaxBand *nb = (PbeParallaxBand *)realloc(
                    g_cam_snap_parallax, (size_t)ncap * sizeof(PbeParallaxBand));
                if (nb) {
                    g_cam_snap_parallax = nb;
                    g_cam_snap_parallax_cap = ncap;
                }
            }
            if (g_cam_snap_parallax && g_cam_snap_parallax_cap >= d->cam_parallax_count) {
                memcpy(g_cam_snap_parallax, d->cam_parallax,
                       (size_t)d->cam_parallax_count * sizeof(PbeParallaxBand));
                g_cam_snap_parallax_count = d->cam_parallax_count;
            } else {
                g_cam_snap_parallax_count = 0u;
            }
        } else {
            g_cam_snap_parallax_count = 0u;
        }
        g_cam_snap_active = d->camera_active;
    } else {
        g_cam_snap_win = NULL;
        g_cam_snap_active = 0;
        g_cam_snap_parallax_count = 0u;
        if (g_cam_snap_parallax) {
            free(g_cam_snap_parallax);
            g_cam_snap_parallax = NULL;
            g_cam_snap_parallax_cap = 0u;
        }
    }
    ReleaseSRWLockExclusive(&g_cam_snap_lock);
}

static void CameraClampXY(const DX *d, float *out_x, float *out_y)
{
    float vw, vh, half_w, half_h, cx, cy, min_cx, max_cx, min_cy, max_cy;
    if (!d || !d->cam_bounds_enabled) return;
    vw = d->viewport_size[0] > 0.0f ? d->viewport_size[0] : (float)d->width;
    vh = d->viewport_size[1] > 0.0f ? d->viewport_size[1] : (float)d->height;
    half_w = (vw * 0.5f) / (d->cam_zoom > 0.0f ? d->cam_zoom : 1.0f);
    half_h = (vh * 0.5f) / (d->cam_zoom > 0.0f ? d->cam_zoom : 1.0f);
    cx = *out_x + vw * 0.5f;
    cy = *out_y + vh * 0.5f;
    min_cx = d->cam_min_x + half_w;
    max_cx = d->cam_max_x - half_w;
    min_cy = d->cam_min_y + half_h;
    max_cy = d->cam_max_y - half_h;
    if (min_cx > max_cx) cx = (d->cam_min_x + d->cam_max_x) * 0.5f;
    else if (cx < min_cx) cx = min_cx;
    else if (cx > max_cx) cx = max_cx;
    if (min_cy > max_cy) cy = (d->cam_min_y + d->cam_max_y) * 0.5f;
    else if (cy < min_cy) cy = min_cy;
    else if (cy > max_cy) cy = max_cy;
    *out_x = cx - vw * 0.5f;
    *out_y = cy - vh * 0.5f;
}

static void CameraClampToBounds(DX *d)
{
    if (!d || !d->cam_bounds_enabled) return;
    CameraClampXY(d, &d->cam_x, &d->cam_y);
}

static void CameraRecompute(DX *d, float shake_x, float shake_y)
{
    float vw, vh, zoom, rad, c, s, ic, is, cx, cy;
    float min_x = FLT_MAX, min_y = FLT_MAX, max_x = -FLT_MAX, max_y = -FLT_MAX;
    float corners_x[4], corners_y[4];
    float eff_x, eff_y;
    if (!d) return;
    CameraClampToBounds(d);
    vw = d->viewport_size[0] > 0.0f ? d->viewport_size[0] : (float)(d->width ? d->width : 1u);
    vh = d->viewport_size[1] > 0.0f ? d->viewport_size[1] : (float)(d->height ? d->height : 1u);
    zoom = (isfinite(d->cam_zoom) && d->cam_zoom > 0.0f) ? d->cam_zoom : 1.0f;
    eff_x = d->cam_x + shake_x;
    eff_y = d->cam_y + shake_y;
    d->cam_shake_cur_x = shake_x;
    d->cam_shake_cur_y = shake_y;
    cx = eff_x + vw * 0.5f;
    cy = eff_y + vh * 0.5f;
    rad = d->cam_rotation * (3.14159265358979323846f / 180.0f);
    c = cosf(rad) * zoom;
    s = sinf(rad) * zoom;
    d->cam_gpu[0] = c;
    d->cam_gpu[1] = s;
    d->cam_gpu[2] = -s;
    d->cam_gpu[3] = c;
    d->cam_gpu[4] = vw * 0.5f - (c * cx - s * cy);
    d->cam_gpu[5] = vh * 0.5f - (s * cx + c * cy);

    ic = cosf(rad) / zoom;
    is = sinf(rad) / zoom;
    d->cam_inv[0] = ic;
    d->cam_inv[1] = -is;
    d->cam_inv[2] = is;
    d->cam_inv[3] = ic;
    d->cam_inv[4] = cx - (ic * (vw * 0.5f) + is * (vh * 0.5f));
    d->cam_inv[5] = cy - (-is * (vw * 0.5f) + ic * (vh * 0.5f));

    corners_x[0] = 0.0f; corners_y[0] = 0.0f;
    corners_x[1] = vw;   corners_y[1] = 0.0f;
    corners_x[2] = 0.0f; corners_y[2] = vh;
    corners_x[3] = vw;   corners_y[3] = vh;
    for (int i = 0; i < 4; ++i) {
        float wx = corners_x[i] * d->cam_inv[0] + corners_y[i] * d->cam_inv[2] + d->cam_inv[4];
        float wy = corners_x[i] * d->cam_inv[1] + corners_y[i] * d->cam_inv[3] + d->cam_inv[5];
        if (wx < min_x) min_x = wx;
        if (wx > max_x) max_x = wx;
        if (wy < min_y) min_y = wy;
        if (wy > max_y) max_y = wy;
    }
    d->cam_world_bounds[0] = min_x;
    d->cam_world_bounds[1] = min_y;
    d->cam_world_bounds[2] = max_x;
    d->cam_world_bounds[3] = max_y;
    d->camera_active = (eff_x != 0.0f || eff_y != 0.0f || zoom != 1.0f || d->cam_rotation != 0.0f) ? 1 : 0;
    ++d->camera_version;
    CameraUpdateSharedSnapshot(d);
}

static int CameraComputeLayerMatrix(const DX *d, int32_t z, float out_cam[6])
{
    int found = 0;
    float fx = 1.0f, fy = 1.0f;
    float vw, vh, zoom, rad, c, s, eff_x, eff_y, cx, cy;
    if (!d || !d->cam_parallax_count || !d->cam_parallax || !out_cam) return 0;
    for (UINT32 i = 0u; i < d->cam_parallax_count; ++i) {
        const PbeParallaxBand *b = &d->cam_parallax[i];
        if (z >= b->z_min && z <= b->z_max) {
            fx = b->fx;
            fy = b->fy;
            found = 1;
        }
    }
    if (!found) return 0;
    vw = d->viewport_size[0] > 0.0f ? d->viewport_size[0] : (float)(d->width ? d->width : 1u);
    vh = d->viewport_size[1] > 0.0f ? d->viewport_size[1] : (float)(d->height ? d->height : 1u);
    zoom = (isfinite(d->cam_zoom) && d->cam_zoom > 0.0f) ? d->cam_zoom : 1.0f;
    eff_x = (d->cam_x + d->cam_shake_cur_x) * fx;
    eff_y = (d->cam_y + d->cam_shake_cur_y) * fy;
    cx = eff_x + vw * 0.5f;
    cy = eff_y + vh * 0.5f;
    rad = d->cam_rotation * (3.14159265358979323846f / 180.0f);
    c = cosf(rad) * zoom;
    s = sinf(rad) * zoom;
    out_cam[0] = c;
    out_cam[1] = s;
    out_cam[2] = -s;
    out_cam[3] = c;
    out_cam[4] = vw * 0.5f - (c * cx - s * cy);
    out_cam[5] = vh * 0.5f - (s * cx + c * cy);
    return 1;
}

static int CameraHasMotion(const DX *d)
{
    return d && (d->cam_follow_active || d->cam_shake_dur > 0.0f);
}

static void CameraStepFrame(DX *d)
{
    float dt = 0.0f;
    float shake_x = 0.0f, shake_y = 0.0f;
    int changed = 0;
    const int had_motion = CameraHasMotion(d);
    if (!d) return;
    if (!had_motion) {
        d->cam_clock_valid = 0;
        return;
    }
    {
        LARGE_INTEGER now;
        if (d->frame_motion_dt_valid) {
            double sec = d->frame_motion_dt;
            d->frame_motion_dt_valid = 0;
            if (sec < 0.0) sec = 0.0;
            if (sec > 0.1) sec = 0.1;
            dt = (float)sec;
            if (QueryPerformanceCounter(&now)) {
                d->cam_last_qpc = now;
                d->cam_clock_valid = 1;
            }
        } else if (QueryPerformanceCounter(&now)) {
            if (d->cam_clock_valid && d->profile_qpc_frequency) {
                double sec = (double)(now.QuadPart - d->cam_last_qpc.QuadPart) /
                             (double)d->profile_qpc_frequency;
                if (sec < 0.0) sec = 0.0;
                if (sec > 0.1) sec = 0.1;
                dt = (float)sec;
            }
            d->cam_last_qpc = now;
            d->cam_clock_valid = 1;
        }
    }
    if (d->cam_follow_active) {
        float xywh[4] = {0};
        uint8_t state = 0u;
        int32_t tid = d->cam_follow_id;
        if (LightSnapshot(d->cam_follow_kind, &tid, 1u, xywh, &state) == 1 && (state & 1u)) {
            uint64_t g = LightTargetGen(d->cam_follow_kind, tid);
            if (d->cam_follow_gen == 0u && g != 0u) d->cam_follow_gen = g;
            if (d->cam_follow_gen && g && g != d->cam_follow_gen) {
                d->cam_follow_active = 0;
            } else {
                float vw = d->viewport_size[0] > 0.0f ? d->viewport_size[0] : (float)d->width;
                float vh = d->viewport_size[1] > 0.0f ? d->viewport_size[1] : (float)d->height;
                float tx = xywh[0] + xywh[2] * 0.5f + d->cam_follow_ox - vw * 0.5f;
                float ty = xywh[1] + xywh[3] * 0.5f + d->cam_follow_oy - vh * 0.5f;
                CameraClampXY(d, &tx, &ty);
                if (d->cam_follow_smooth <= 0.0f || dt <= 0.0f) {
                    if (d->cam_follow_smooth <= 0.0f) {
                        if (d->cam_x != tx || d->cam_y != ty) {
                            d->cam_x = tx; d->cam_y = ty; changed = 1;
                        }
                    }
                } else {
                    float alpha = 1.0f - expf(-d->cam_follow_smooth * dt);
                    float nx = d->cam_x + (tx - d->cam_x) * alpha;
                    float ny = d->cam_y + (ty - d->cam_y) * alpha;
                    if (fabsf(tx - nx) < 0.01f) nx = tx;
                    if (fabsf(ty - ny) < 0.01f) ny = ty;
                    if (nx != d->cam_x || ny != d->cam_y) {
                        d->cam_x = nx; d->cam_y = ny; changed = 1;
                    }
                }
            }
        } else {
            d->cam_follow_active = 0;
        }
    }
    if (d->cam_shake_dur > 0.0f) {
        d->cam_shake_elapsed += dt;
        if (d->cam_shake_elapsed >= d->cam_shake_dur) {
            d->cam_shake_dur = 0.0f;
            d->cam_shake_amp = 0.0f;
            d->cam_shake_elapsed = 0.0f;
            changed = 1;
        } else {
            float decay = 1.0f - (d->cam_shake_elapsed / d->cam_shake_dur);
            float t = d->cam_shake_elapsed * d->cam_shake_freq * 6.28318530718f;
            float seed = (float)(d->cam_shake_seed & 1023u) * 0.017f;
            shake_x = sinf(t * 1.13f + seed) * d->cam_shake_amp * decay;
            shake_y = cosf(t * 1.37f + seed * 1.7f) * d->cam_shake_amp * decay;
            changed = 1;
        }
    }
    if (changed) CameraRecompute(d, shake_x, shake_y);
    if (had_motion && !CameraHasMotion(d)) MotionTimerSync(d);
}

static void SetDimensions(DX *d)
{
    d->viewport_size[0] = (float)d->width;
    d->viewport_size[1] = (float)d->height;
    d->viewport.TopLeftX = 0.0f;
    d->viewport.TopLeftY = 0.0f;
    d->viewport.Width = (float)d->width;
    d->viewport.Height = (float)d->height;
    d->viewport.MinDepth = 0.0f;
    d->viewport.MaxDepth = 1.0f;
    d->scissor.left = 0;
    d->scissor.top = 0;
    d->scissor.right = (LONG)d->width;
    d->scissor.bottom = (LONG)d->height;
    CameraRecompute(d, 0.0f, 0.0f);
}

static void ReleaseBackbuffers(DX *d)
{
    for (UINT32 i = 0; i < BACKBUFFER_COUNT; ++i) {
        if (d->backbuffers[i]) {
            ID3D12Resource_Release(d->backbuffers[i]);
            d->backbuffers[i] = NULL;
        }
    }
}

static HRESULT CreateBackbufferViews(DX *d)
{
    D3D12_CPU_DESCRIPTOR_HANDLE handle;
    handle.ptr = d->rtv_start;
    for (UINT32 i = 0; i < BACKBUFFER_COUNT; ++i) {
        HRESULT hr = IDXGISwapChain3_GetBuffer(d->swapchain, i, &IID_ID3D12Resource,
                                               (void **)&d->backbuffers[i]);
        if (FAILED(hr)) {
            if (d->procedural_palette_buf) {
        if (d->procedural_palette_mapped)
            ID3D12Resource_Unmap(d->procedural_palette_buf, 0, NULL);
        ID3D12Resource_Release(d->procedural_palette_buf);
        d->procedural_palette_buf = NULL;
    }
    d->procedural_palette_mapped = NULL;
    d->procedural_palette_gpu_cap = 0u;
    free(d->procedural_palette);
    d->procedural_palette = NULL;
    d->procedural_palette_cap = 0u;
    d->procedural_palette_count = 0u;
    ReleaseBackbuffers(d);
            return hr;
        }
        ID3D12Device_CreateRenderTargetView(d->device, d->backbuffers[i], NULL, handle);
        handle.ptr += d->rtv_stride;
    }
    return S_OK;
}

static HRESULT CreateBufferResource(DX *d, UINT64 bytes, D3D12_HEAP_TYPE heap_type,
                                    D3D12_RESOURCE_STATES initial_state,
                                    ID3D12Resource **resource)
{
    D3D12_HEAP_PROPERTIES hp;
    D3D12_RESOURCE_DESC rd;
    if (d->limit_upload_bytes && heap_type == D3D12_HEAP_TYPE_UPLOAD &&
        bytes > d->limit_upload_bytes)
        return E_OUTOFMEMORY;
    memset(&hp, 0, sizeof(hp));
    memset(&rd, 0, sizeof(rd));
    hp.Type = heap_type;
    hp.CreationNodeMask = 1;
    hp.VisibleNodeMask = 1;
    rd.Dimension = D3D12_RESOURCE_DIMENSION_BUFFER;
    rd.Alignment = 0;
    rd.Width = bytes ? bytes : 256u;
    rd.Height = 1;
    rd.DepthOrArraySize = 1;
    rd.MipLevels = 1;
    rd.Format = DXGI_FORMAT_UNKNOWN;
    rd.SampleDesc.Count = 1;
    rd.Layout = D3D12_TEXTURE_LAYOUT_ROW_MAJOR;
    return ID3D12Device_CreateCommittedResource(d->device, &hp, D3D12_HEAP_FLAG_NONE,
                                                &rd, initial_state, NULL,
                                                &IID_ID3D12Resource, (void **)resource);
}

static HRESULT EnsureGpuProfileResources(DX *d)
{
    HRESULT hr;
    if (!d->profile_query) {
        D3D12_QUERY_HEAP_DESC desc;
        memset(&desc, 0, sizeof(desc));
        desc.Type = D3D12_QUERY_HEAP_TYPE_TIMESTAMP;
        desc.Count = FRAME_COUNT * 2u;
        hr = ID3D12Device_CreateQueryHeap(d->device, &desc,
                    &IID_ID3D12QueryHeap, (void **)&d->profile_query);
        if (FAILED(hr)) return hr;
    }
    if (!d->profile_readback) {
        hr = CreateBufferResource(d, FRAME_COUNT * 2u * sizeof(UINT64),
                    D3D12_HEAP_TYPE_READBACK, D3D12_RESOURCE_STATE_COPY_DEST,
                    &d->profile_readback);
        if (FAILED(hr)) return hr;
    }
    if (!d->profile_frequency) {
        hr = ID3D12CommandQueue_GetTimestampFrequency(d->queue,
                                                       &d->profile_frequency);
        if (FAILED(hr) || !d->profile_frequency)
            return FAILED(hr) ? hr : E_FAIL;
    }
    return S_OK;
}

static int ReadGpuProfile(DX *d, UINT32 frame_index)
{
    D3D12_RANGE read_range = {0u, FRAME_COUNT * 2u * sizeof(UINT64)};
    D3D12_RANGE no_write = {0u, 0u};
    const UINT64 *timestamps = NULL;
    UINT32 query_offset = (frame_index % FRAME_COUNT) * 2u;
    HRESULT hr = ID3D12Resource_Map(d->profile_readback, 0, &read_range,
                                    (void **)&timestamps);
    if (FAILED(hr) || !timestamps) {
        SetLastHRESULT(d, FAILED(hr) ? hr : E_FAIL);
        return 0;
    }
    if (timestamps[query_offset + 1u] >= timestamps[query_offset] &&
        d->profile_frequency) {
        long double ns = (long double)(timestamps[query_offset + 1u] -
                                       timestamps[query_offset]) *
                         1000000000.0L / (long double)d->profile_frequency;
        d->profile_gpu_ns = ns >= (long double)UINT64_MAX
            ? UINT64_MAX : (UINT64)ns;
    } else {
        d->profile_gpu_ns = 0u;
    }
    ID3D12Resource_Unmap(d->profile_readback, 0, &no_write);
    return 1;
}

static void FlushRetiredResources(DX *d, int force)
{
    PbeRetiredResource *items;
    UINT64 completed = 0u;
    UINT32 keep = 0u;
    if (!d) return;
    items = (PbeRetiredResource *)d->retired_res;
    if (!force && d->retired_count && d->fence)
        completed = ID3D12Fence_GetCompletedValue(d->fence);
    for (UINT32 i = 0u; i < d->retired_count; ++i) {
        PbeRetiredResource r = items[i];
        if (!force && (!d->fence || r.fence_value > completed)) {
            items[keep++] = r;
            continue;
        }
        if (r.res) {
            if (r.unmap) ID3D12Resource_Unmap(r.res, 0, NULL);
            ID3D12Resource_Release(r.res);
        }
    }
    d->retired_count = keep;
    if (force) {
        free(d->retired_res);
        d->retired_res = NULL;
        d->retired_capacity = 0u;
    }
}

static void RetireResource(DX *d, ID3D12Resource *res, int unmap)
{
    PbeRetiredResource *items;
    if (!res) return;
    if (!d || !d->fence || d->next_fence == 0u) {
        if (unmap) ID3D12Resource_Unmap(res, 0, NULL);
        ID3D12Resource_Release(res);
        return;
    }
    FlushRetiredResources(d, 0);
    if (d->retired_count >= d->retired_capacity) {
        UINT32 new_cap = d->retired_capacity ? d->retired_capacity * 2u : 16u;
        PbeRetiredResource *next = (PbeRetiredResource *)realloc(
            d->retired_res, (size_t)new_cap * sizeof(PbeRetiredResource));
        if (!next) {
            (void)WaitAll(d);
            FlushRetiredResources(d, 0);
            if (unmap) ID3D12Resource_Unmap(res, 0, NULL);
            ID3D12Resource_Release(res);
            return;
        }
        d->retired_res = next;
        d->retired_capacity = new_cap;
    }
    items = (PbeRetiredResource *)d->retired_res;
    items[d->retired_count++] = (PbeRetiredResource){ res, d->next_fence, unmap };
}

static void ReleaseFrameUploads(DX *d)
{
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        FrameResources *f = &d->frames[i];
        if (f->upload) {
            if (f->mapped) ID3D12Resource_Unmap(f->upload, 0, NULL);
            f->mapped = NULL;
            ID3D12Resource_Release(f->upload);
            f->upload = NULL;
        }
    }
}

static void ReleaseDynamicGpuBuffers(DX *d)
{
    if (d->instance_buffer) {
        ID3D12Resource_Release(d->instance_buffer);
        d->instance_buffer = NULL;
    }
    if (d->order_buffer) {
        ID3D12Resource_Release(d->order_buffer);
        d->order_buffer = NULL;
    }
    d->gpu_instance_capacity = 0;
    d->gpu_order_capacity = 0;
    d->instance_state = D3D12_RESOURCE_STATE_COPY_DEST;
    d->order_state = D3D12_RESOURCE_STATE_COPY_DEST;
    d->instance_default_synced = 0;
    d->order_gpu_synced = 0;
}

static HRESULT CreateOneUpload(DX *d, UINT64 total, FrameResources *frame)
{
    D3D12_RANGE no_read = {0, 0};
    HRESULT hr;
    if (!total) return S_OK;
    hr = CreateBufferResource(d, total, D3D12_HEAP_TYPE_UPLOAD,
                              D3D12_RESOURCE_STATE_GENERIC_READ, &frame->upload);
    if (FAILED(hr)) return hr;
    hr = ID3D12Resource_Map(frame->upload, 0, &no_read, (void **)&frame->mapped);
    if (FAILED(hr)) {
        ID3D12Resource_Release(frame->upload);
        frame->upload = NULL;
        frame->mapped = NULL;
        return hr;
    }
    return S_OK;
}

static HRESULT ResizeDynamicGpuBuffers(DX *d, UINT32 instance_capacity, UINT32 order_capacity)
{
    HRESULT hr = S_OK;
    ID3D12Resource *new_instance = NULL;
    ID3D12Resource *new_order = NULL;
    FrameResources new_uploads[FRAME_COUNT];
    UINT64 instance_bytes = (UINT64)instance_capacity * d->rect_bytes;
    UINT64 radius_bytes = (UINT64)instance_capacity * sizeof(float);
    UINT64 style_bytes = (UINT64)instance_capacity * sizeof(PbeRectBorderStyle);
    UINT64 data_bytes = instance_bytes + radius_bytes + style_bytes;
    UINT64 order_offset = (data_bytes + 255u) & ~UINT64_C(255);
    UINT64 order_bytes = (UINT64)order_capacity * sizeof(UINT32);
    UINT64 total = order_offset + order_bytes;
    memset(new_uploads, 0, sizeof(new_uploads));
    if (data_bytes < instance_bytes || data_bytes < radius_bytes ||
        data_bytes < style_bytes || order_offset < data_bytes ||
        total < order_offset) return E_OUTOFMEMORY;

    if (instance_capacity) {
        hr = CreateBufferResource(d, data_bytes, D3D12_HEAP_TYPE_DEFAULT,
                                  D3D12_RESOURCE_STATE_COPY_DEST, &new_instance);
        if (FAILED(hr)) goto fail;
    }
    if (order_capacity) {
        hr = CreateBufferResource(d, order_bytes, D3D12_HEAP_TYPE_DEFAULT,
                                  D3D12_RESOURCE_STATE_COPY_DEST, &new_order);
        if (FAILED(hr)) goto fail;
    }
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        hr = CreateOneUpload(d, total, &new_uploads[i]);
        if (FAILED(hr)) goto fail;
    }

    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        ID3D12Resource *old_up = d->frames[i].upload;
        int unmap = d->frames[i].mapped != NULL;
        d->frames[i].mapped = new_uploads[i].mapped;
        d->frames[i].upload = new_uploads[i].upload;
        new_uploads[i].upload = NULL;
        new_uploads[i].mapped = NULL;
        RetireResource(d, old_up, unmap);
    }
    RetireResource(d, d->instance_buffer, 0);
    RetireResource(d, d->order_buffer, 0);
    d->instance_buffer = new_instance;
    d->order_buffer = new_order;
    new_instance = NULL;
    new_order = NULL;
    d->gpu_instance_capacity = instance_capacity;
    d->gpu_order_capacity = order_capacity;
    d->instance_state = D3D12_RESOURCE_STATE_COPY_DEST;
    d->order_state = D3D12_RESOURCE_STATE_COPY_DEST;
    d->instance_default_synced = 0;
    d->order_gpu_synced = 0;
    return S_OK;

fail:
    if (new_instance) ID3D12Resource_Release(new_instance);
    if (new_order) ID3D12Resource_Release(new_order);
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        if (new_uploads[i].upload) {
            if (new_uploads[i].mapped) ID3D12Resource_Unmap(new_uploads[i].upload, 0, NULL);
            ID3D12Resource_Release(new_uploads[i].upload);
        }
    }
    return hr;
}

static UINT32 DesiredCapacityMin(UINT32 required, UINT32 current, UINT32 floor_cap)
{
    UINT32 target;
    UINT32 effective = required > floor_cap ? required : floor_cap;
    /* Mantieni una piccola riserva dopo aver svuotato la scena, per evitare
       destroy/create ripetuti delle risorse GPU durante l'uso normale. */
    if (!effective) return current > MIN_CAPACITY ? MIN_CAPACITY : current;
    if (effective > current) return NextPowerOfTwo(effective);
    if (current > MIN_CAPACITY && (uint64_t)effective * 4u <= current) {
        UINT32 doubled = effective > UINT32_MAX / 2u ? UINT32_MAX : effective * 2u;
        target = NextPowerOfTwo(doubled);
        if (target && target < current) {
            if (target < floor_cap) target = floor_cap;
            if (target < current) return target;
        }
    }
    return current;
}

static UINT32 DesiredCapacity(UINT32 required, UINT32 current)
{
    return DesiredCapacityMin(required, current, 0u);
}

static HRESULT EnsureGpuCapacity(DX *d, UINT32 need_instances,
                                 UINT32 need_order, int *resized)
{
    UINT32 old_instances = d->gpu_instance_capacity;
    UINT32 old_order = d->gpu_order_capacity;
    UINT32 new_instances = DesiredCapacityMin(need_instances, old_instances, d->reserve_rects);
    UINT32 new_order = DesiredCapacityMin(need_order, old_order, d->reserve_rects);
    HRESULT hr;
    *resized = 0;
    if ((need_instances && !new_instances) || (need_order && !new_order))
        return E_OUTOFMEMORY;
    if (new_instances == old_instances && new_order == old_order) return S_OK;
    hr = ResizeDynamicGpuBuffers(d, new_instances, new_order);
    /* Lo shrink è facoltativo: se fallisce, conserviamo la capacità maggiore. */
    if (FAILED(hr) && new_instances <= old_instances && new_order <= old_order)
        return S_OK;
    if (SUCCEEDED(hr)) *resized = 1;
    return hr;
}

typedef struct RectGpuRGBA8 {
    float x, y, w, h;
    uint32_t rgba;
} RectGpuRGBA8;

typedef struct RectGpuRGBA32 {
    float x, y, w, h;
    float r, g, b, a;
} RectGpuRGBA32;

typedef struct RectGpuXYRGBA8 {
    float x, y;
    uint32_t rgba;
} RectGpuXYRGBA8;

_Static_assert(sizeof(RectGpuRGBA8) == 20u, "Rect RGBA8 stride must be 20 bytes");
_Static_assert(sizeof(RectGpuRGBA32) == 32u, "Rect RGBA32 stride must be 32 bytes");
_Static_assert(sizeof(RectGpuXYRGBA8) == 12u, "Rect XY_RGBA8 stride must be 12 bytes");

static inline uint32_t RectChannel8(float value)
{
    /* Saturazione + arrotondamento al byte piu' vicino. NaN e valori <= 0
       diventano 0; valori >= 1 diventano 255. */
    if (!(value > 0.0f)) return 0u;
    if (value >= 1.0f) return 255u;
    return (uint32_t)(value * 255.0f + 0.5f);
}

static inline uint32_t RectPackRGBA8(float r, float g, float b, float a)
{
    return RectChannel8(r) | (RectChannel8(g) << 8) |
           (RectChannel8(b) << 16) | (RectChannel8(a) << 24);
}

/* Converte quattro colori RGBA SoA in quattro uint32 RGBA8. SSE2 e'
   disponibile su ogni CPU x86-64: evita 16 clamp/branch scalari per blocco.
   Il risultato mantiene l'arrotondamento del percorso scalare (x*255 + 0.5). */
static inline __m128i RectPackRGBA8x4(const float * restrict r,
                                     const float * restrict g,
                                     const float * restrict b,
                                     const float * restrict a)
{
    const __m128 zero = _mm_setzero_ps();
    const __m128 one = _mm_set1_ps(1.0f);
    const __m128 scale = _mm_set1_ps(255.0f);
    const __m128 half = _mm_set1_ps(0.5f);
    const __m128i izero = _mm_setzero_si128();
    __m128 vr = _mm_min_ps(_mm_max_ps(_mm_loadu_ps(r), zero), one);
    __m128 vg = _mm_min_ps(_mm_max_ps(_mm_loadu_ps(g), zero), one);
    __m128 vb = _mm_min_ps(_mm_max_ps(_mm_loadu_ps(b), zero), one);
    __m128 va = _mm_min_ps(_mm_max_ps(_mm_loadu_ps(a), zero), one);
    __m128i ir = _mm_cvttps_epi32(_mm_add_ps(_mm_mul_ps(vr, scale), half));
    __m128i ig = _mm_cvttps_epi32(_mm_add_ps(_mm_mul_ps(vg, scale), half));
    __m128i ib = _mm_cvttps_epi32(_mm_add_ps(_mm_mul_ps(vb, scale), half));
    __m128i ia = _mm_cvttps_epi32(_mm_add_ps(_mm_mul_ps(va, scale), half));
    __m128i r8 = _mm_packus_epi16(_mm_packs_epi32(ir, izero), izero);
    __m128i g8 = _mm_packus_epi16(_mm_packs_epi32(ig, izero), izero);
    __m128i b8 = _mm_packus_epi16(_mm_packs_epi32(ib, izero), izero);
    __m128i a8 = _mm_packus_epi16(_mm_packs_epi32(ia, izero), izero);
    __m128i rg = _mm_unpacklo_epi8(r8, g8);
    __m128i ba = _mm_unpacklo_epi8(b8, a8);
    return _mm_unpacklo_epi16(rg, ba);
}

#if defined(__GNUC__) || defined(__clang__)
__attribute__((target("avx2")))
static void RectPackRGBA8x8(const float * restrict r,
                            const float * restrict g,
                            const float * restrict b,
                            const float * restrict a,
                            uint32_t * restrict out)
{
    const __m256 zero = _mm256_setzero_ps();
    const __m256 one = _mm256_set1_ps(1.0f);
    const __m256 scale = _mm256_set1_ps(255.0f);
    const __m256 half = _mm256_set1_ps(0.5f);
    __m256 vr = _mm256_min_ps(_mm256_max_ps(_mm256_loadu_ps(r), zero), one);
    __m256 vg = _mm256_min_ps(_mm256_max_ps(_mm256_loadu_ps(g), zero), one);
    __m256 vb = _mm256_min_ps(_mm256_max_ps(_mm256_loadu_ps(b), zero), one);
    __m256 va = _mm256_min_ps(_mm256_max_ps(_mm256_loadu_ps(a), zero), one);
    __m256i ri = _mm256_cvttps_epi32(_mm256_add_ps(_mm256_mul_ps(vr, scale), half));
    __m256i gi = _mm256_cvttps_epi32(_mm256_add_ps(_mm256_mul_ps(vg, scale), half));
    __m256i bi = _mm256_cvttps_epi32(_mm256_add_ps(_mm256_mul_ps(vb, scale), half));
    __m256i ai = _mm256_cvttps_epi32(_mm256_add_ps(_mm256_mul_ps(va, scale), half));
    __m256i rg = _mm256_or_si256(ri, _mm256_slli_epi32(gi, 8));
    __m256i ba = _mm256_or_si256(_mm256_slli_epi32(bi, 16),
                                 _mm256_slli_epi32(ai, 24));
    _mm256_storeu_si256((__m256i *)out, _mm256_or_si256(rg, ba));
}

static int RectCpuHasAVX2(void)
{
    static int available = -1;
    if (available < 0) {
        __builtin_cpu_init();
        available = __builtin_cpu_supports("avx2") ? 1 : 0;
    }
    return available;
}
#else
static int RectCpuHasAVX2(void) { return 0; }
#endif

/* Un singolo record: usato nel percorso sparso/compatibile. */
static void PackInstanceVisible(const DX *d, UINT32 slot, uint8_t *destination)
{
    const SceneMemory *S = &d->sc->scene;
    if (d->rect_format == PBE_RECT_GPU_XY_RGBA8 ||
        d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA) {
        RectGpuXYRGBA8 *out = (RectGpuXYRGBA8 *)destination;
        out->x = S->x[slot]; out->y = S->y[slot];
        out->rgba = d->sc->rgba8_valid ? S->rgba8[slot]
            : RectPackRGBA8(S->r[slot], S->g[slot], S->b[slot], S->a[slot]);
    } else if (d->rect_format == PBE_RECT_GPU_RGBA8) {
        RectGpuRGBA8 *out = (RectGpuRGBA8 *)destination;
        out->x = S->x[slot]; out->y = S->y[slot];
        out->w = S->w[slot]; out->h = S->h[slot];
        out->rgba = d->sc->rgba8_valid ? S->rgba8[slot]
            : RectPackRGBA8(S->r[slot], S->g[slot], S->b[slot], S->a[slot]);
    } else {
        RectGpuRGBA32 *out = (RectGpuRGBA32 *)destination;
        out->x = S->x[slot]; out->y = S->y[slot];
        out->w = S->w[slot]; out->h = S->h[slot];
        out->r = S->r[slot]; out->g = S->g[slot];
        out->b = S->b[slot]; out->a = S->a[slot];
    }
}

/* Full upload denso: l'invariante render_order[i] == i e' stata verificata
   dal chiamante. Niente controlli order_pos, niente funzione per elemento e
   nessuna copia scalare tramite memcpy: il compilatore vede un ciclo unico
   su otto SoA e puo' schedulare direttamente i load/store. */
static void PackInstanceRangeVisible(const DX *d, UINT32 count, uint8_t *destination)
{
    const SceneMemory *S = &d->sc->scene;
    if (d->sc->borrow_active && d->sc->borrow_rgba8 && d->instance_layout_planar &&
        d->sc->palette_source_x && d->sc->palette_source_y) {
        /* Corsia MAX a colori pieni: tre memcpy sequenziali dal chiamante
           all'upload heap, nessuna copia intermedia in SceneMemory. */
        const UINT64 plane_bytes = (UINT64)d->gpu_instance_capacity * sizeof(float);
        const size_t bytes = (size_t)count * sizeof(float);
        /* Caso MAX zero-copy: Pack* ha scritto direttamente nei tre stream
           del frame upload gia' mappato. In quel caso non copiare il buffer
           su se stesso (e soprattutto non rileggere memoria write-combined). */
        if ((const uint8_t *)d->sc->palette_source_x == destination &&
            (const uint8_t *)d->sc->palette_source_y == destination + plane_bytes &&
            (const uint8_t *)d->sc->borrow_rgba8 == destination + plane_bytes * 2u)
            return;
        memcpy(destination, d->sc->palette_source_x, bytes);
        memcpy(destination + plane_bytes, d->sc->palette_source_y, bytes);
        memcpy(destination + plane_bytes * 2u, d->sc->borrow_rgba8, bytes);
        return;
    }
    if (d->sc->palette_active && d->instance_layout_planar && d->sc->palette_rgba8) {
        const UINT64 plane_bytes = (UINT64)d->gpu_instance_capacity * sizeof(float);
        const size_t xy_bytes = (size_t)count * sizeof(float);
        const size_t palette_bytes = (size_t)d->sc->palette_count * sizeof(uint32_t);
        const float *src_x = d->sc->palette_source_x
            ? d->sc->palette_source_x : S->x;
        const float *src_y = d->sc->palette_source_y
            ? d->sc->palette_source_y : S->y;
        memcpy(destination, src_x, xy_bytes);
        memcpy(destination + plane_bytes, src_y, xy_bytes);
        memcpy(destination + plane_bytes * 2u, d->sc->palette_rgba8, palette_bytes);
        return;
    }
    if (d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA && d->instance_layout_planar) {
        const size_t cap_bytes = (size_t)d->gpu_instance_capacity * sizeof(float);
        uint8_t *base = destination;
        uint32_t *rgba = (uint32_t *)(base + cap_bytes * 2u);
        UINT32 i = 0u;
        const size_t bytes = (size_t)count * sizeof(float);
        /* Le coordinate sono gia' SoA: due copie sequenziali, senza gather.
           Il fast batch aggiorna il piano RGBA8 insieme ai float; quando la
           cache e' valida evitiamo quattro load SoA, clamp e conversioni SIMD. */
        memcpy(base, S->x, bytes);
        memcpy(base + cap_bytes, S->y, bytes);
        if (d->sc->rgba8_valid) {
            memcpy(rgba, S->rgba8, (size_t)count * sizeof(uint32_t));
        } else {
#if defined(__GNUC__) || defined(__clang__)
            if (RectCpuHasAVX2()) {
                for (; i + 8u <= count; i += 8u)
                    RectPackRGBA8x8(S->r + i, S->g + i, S->b + i, S->a + i, rgba + i);
            }
#endif
            for (; i + 4u <= count; i += 4u)
                _mm_storeu_si128((__m128i *)(rgba + i),
                    RectPackRGBA8x4(S->r + i, S->g + i, S->b + i, S->a + i));
            for (; i < count; ++i)
                rgba[i] = RectPackRGBA8(S->r[i], S->g[i], S->b[i], S->a[i]);
        }
        return;
    }
    if (d->rect_format == PBE_RECT_GPU_XY_RGBA8 ||
        d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA) {
        RectGpuXYRGBA8 *out = (RectGpuXYRGBA8 *)destination;
        const float * restrict x = S->x;
        const float * restrict y = S->y;
        const float * restrict r = S->r;
        const float * restrict g = S->g;
        const float * restrict b = S->b;
        const float * restrict a = S->a;
        UINT32 i = 0u;
        if (d->sc->rgba8_valid) {
            const uint32_t * restrict c = S->rgba8;
            for (; i + 4u <= count; i += 4u) {
                out[i + 0u].x = x[i + 0u]; out[i + 0u].y = y[i + 0u]; out[i + 0u].rgba = c[i + 0u];
                out[i + 1u].x = x[i + 1u]; out[i + 1u].y = y[i + 1u]; out[i + 1u].rgba = c[i + 1u];
                out[i + 2u].x = x[i + 2u]; out[i + 2u].y = y[i + 2u]; out[i + 2u].rgba = c[i + 2u];
                out[i + 3u].x = x[i + 3u]; out[i + 3u].y = y[i + 3u]; out[i + 3u].rgba = c[i + 3u];
            }
            for (; i < count; ++i) {
                out[i].x = x[i]; out[i].y = y[i]; out[i].rgba = c[i];
            }
        } else {
            for (; i + 4u <= count; i += 4u) {
                uint32_t packed[4];
                _mm_storeu_si128((__m128i *)packed,
                                 RectPackRGBA8x4(r + i, g + i, b + i, a + i));
                out[i + 0u].x = x[i + 0u]; out[i + 0u].y = y[i + 0u];
                out[i + 0u].rgba = packed[0];
                out[i + 1u].x = x[i + 1u]; out[i + 1u].y = y[i + 1u];
                out[i + 1u].rgba = packed[1];
                out[i + 2u].x = x[i + 2u]; out[i + 2u].y = y[i + 2u];
                out[i + 2u].rgba = packed[2];
                out[i + 3u].x = x[i + 3u]; out[i + 3u].y = y[i + 3u];
                out[i + 3u].rgba = packed[3];
            }
            for (; i < count; ++i) {
                out[i].x = x[i]; out[i].y = y[i];
                out[i].rgba = RectPackRGBA8(r[i], g[i], b[i], a[i]);
            }
        }
    } else if (d->rect_format == PBE_RECT_GPU_RGBA8) {
        RectGpuRGBA8 *out = (RectGpuRGBA8 *)destination;
        const float * restrict x = S->x;
        const float * restrict y = S->y;
        const float * restrict w = S->w;
        const float * restrict h = S->h;
        const float * restrict r = S->r;
        const float * restrict g = S->g;
        const float * restrict b = S->b;
        const float * restrict a = S->a;
        if (d->sc->rgba8_valid) {
            const uint32_t * restrict c = S->rgba8;
            for (UINT32 i = 0; i < count; ++i) {
                out[i].x = x[i]; out[i].y = y[i];
                out[i].w = w[i]; out[i].h = h[i];
                out[i].rgba = c[i];
            }
        } else {
            for (UINT32 i = 0; i < count; ++i) {
                out[i].x = x[i]; out[i].y = y[i];
                out[i].w = w[i]; out[i].h = h[i];
                out[i].rgba = RectPackRGBA8(r[i], g[i], b[i], a[i]);
            }
        }
    } else {
        RectGpuRGBA32 *out = (RectGpuRGBA32 *)destination;
        const float * restrict x = S->x;
        const float * restrict y = S->y;
        const float * restrict w = S->w;
        const float * restrict h = S->h;
        const float * restrict r = S->r;
        const float * restrict g = S->g;
        const float * restrict b = S->b;
        const float * restrict a = S->a;
        for (UINT32 i = 0; i < count; ++i) {
            out[i].x = x[i]; out[i].y = y[i];
            out[i].w = w[i]; out[i].h = h[i];
            out[i].r = r[i]; out[i].g = g[i];
            out[i].b = b[i]; out[i].a = a[i];
        }
    }
}

static void PackInstance(const DX *d, UINT32 slot, uint8_t *destination)
{
    if (d->sc->scene.order_pos[slot] < 0) {
        memset(destination, 0, d->rect_bytes);
        return;
    }
    PackInstanceVisible(d, slot, destination);
}

static void PackInstanceAndRadius(const DX *d, UINT32 slot, uint8_t *base)
{
    const UINT64 radius_offset = (UINT64)d->gpu_instance_capacity * d->rect_bytes;
    PackInstance(d, slot, base + (size_t)slot * d->rect_bytes);
    ((float *)(base + radius_offset))[slot] =
        d->sc->scene.corner_radius[slot];
}
#if defined(__GNUC__) || defined(__clang__)
#define CTZ64(v) ((UINT32)__builtin_ctzll((unsigned long long)(v)))
#else
#include <intrin.h>
static UINT32 Ctz64(uint64_t v)
{
    unsigned long index;
    _BitScanForward64(&index, v);
    return (UINT32)index;
}
#define CTZ64(v) Ctz64(v)
#endif

static void RecordInstanceCopy(ID3D12GraphicsCommandList *list, DX *d,
                               UINT64 source_offset, UINT32 first, UINT32 end)
{
    UINT64 offset = (UINT64)first * d->rect_bytes;
    UINT64 bytes = (UINT64)(end - first) * d->rect_bytes;
    UINT64 radius_offset = (UINT64)d->gpu_instance_capacity * d->rect_bytes;
    UINT64 radius_bytes = (UINT64)(end - first) * sizeof(float);
    if (bytes) ID3D12GraphicsCommandList_CopyBufferRegion(list, d->instance_buffer,
                                                         offset, d->frames[d->frame_index].upload,
                                                         source_offset + offset, bytes);
    if (radius_bytes)
        ID3D12GraphicsCommandList_CopyBufferRegion(
            list, d->instance_buffer, radius_offset + (UINT64)first * sizeof(float),
            d->frames[d->frame_index].upload,
            source_offset + radius_offset + (UINT64)first * sizeof(float),
            radius_bytes);
}

static void UploadInstanceData(DX *d, FrameResources *frame, int direct_upload)
{
    uint8_t *map = frame->mapped;
    const UINT64 radius_offset = (UINT64)d->gpu_instance_capacity * d->rect_bytes;
    if (!d->instance_buffer || !d->sc->used) {
        d->sc->dirty_count = 0;
        if (d->sc->dirty_words && d->sc->scene.dirty_bits)
            memset(d->sc->scene.dirty_bits, 0, (size_t)d->sc->dirty_words * sizeof(uint64_t));
        if (d->sc->dirty_summary_words && d->sc->scene.dirty_summary)
            memset(d->sc->scene.dirty_summary, 0,
                   (size_t)d->sc->dirty_summary_words * sizeof(uint64_t));
        d->sc->instance_full_dirty = 0;
        d->sc->border_style_dirty = 0;
        return;
    }
    if (d->sc->border_style_dirty) {
        const UINT64 style_offset = radius_offset +
            (UINT64)d->gpu_instance_capacity * sizeof(float);
        const UINT64 style_bytes =
            (UINT64)d->sc->used * sizeof(PbeRectBorderStyle);
        memcpy(map + style_offset, d->sc->scene.border_style, (size_t)style_bytes);
        if (d->sc->material_used) {
            PbeRectBorderStyle *styles = (PbeRectBorderStyle *)(map + style_offset);
            for (UINT32 i = 0; i < d->sc->used; ++i) {
                uint8_t m = d->sc->scene.material[i];
                if (m & 1u) styles[i].flags |= PBE_RECT_GPU_UNLIT;
                if (m & 2u) styles[i].flags |= PBE_RECT_GPU_HUD;
            }
        }
        ID3D12GraphicsCommandList_CopyBufferRegion(
            frame->list, d->instance_buffer, style_offset,
            frame->upload, style_offset, style_bytes);
        d->sc->border_style_dirty = 0;
    }

    if (d->sc->instance_full_dirty ||
        (d->sc->count && (uint64_t)d->sc->dirty_count * 3u > d->sc->count)) {
        if (direct_upload || d->instance_layout_planar) {
            PackInstanceRangeVisible(d, d->sc->used, map);
        } else {
            for (UINT32 slot = 0; slot < d->sc->used; ++slot)
                PackInstanceAndRadius(d, slot, map);
        }
        if (direct_upload || d->instance_layout_planar) {
            float *radius_map = (float *)(map + radius_offset);
            for (UINT32 slot = 0; slot < d->sc->used; ++slot)
                radius_map[slot] = d->sc->scene.corner_radius[slot];
        }
        if (!direct_upload) {
            if (d->instance_layout_planar) {
                const UINT64 plane_bytes = (UINT64)d->gpu_instance_capacity * sizeof(float);
                const UINT64 bytes = (UINT64)d->sc->used * sizeof(float);
                ID3D12GraphicsCommandList_CopyBufferRegion(frame->list, d->instance_buffer,
                                                           0, frame->upload, 0, bytes);
                ID3D12GraphicsCommandList_CopyBufferRegion(frame->list, d->instance_buffer,
                                                           plane_bytes, frame->upload,
                                                           plane_bytes, bytes);
                ID3D12GraphicsCommandList_CopyBufferRegion(frame->list, d->instance_buffer,
                                                           plane_bytes * 2u, frame->upload,
                                                           plane_bytes * 2u, bytes);
            } else {
                ID3D12GraphicsCommandList_CopyBufferRegion(frame->list, d->instance_buffer,
                                                           0, frame->upload, 0,
                                                           (UINT64)d->sc->used * d->rect_bytes);
            }
            ID3D12GraphicsCommandList_CopyBufferRegion(
                frame->list, d->instance_buffer, radius_offset, frame->upload,
                radius_offset, (UINT64)d->sc->used * sizeof(float));
        }
        memset(d->sc->scene.dirty_bits, 0, (size_t)d->sc->dirty_words * sizeof(uint64_t));
        memset(d->sc->scene.dirty_summary, 0,
               (size_t)d->sc->dirty_summary_words * sizeof(uint64_t));
        d->sc->dirty_count = 0;
        d->sc->instance_full_dirty = 0;
        return;
    }

    if (!d->sc->dirty_count) return;

    UINT32 run_start = INVALID_SLOT;
    UINT32 run_end = 0;
    for (UINT32 summary_index = 0; summary_index < d->sc->dirty_summary_words;
         ++summary_index) {
        uint64_t summary = d->sc->scene.dirty_summary[summary_index];
        while (summary) {
            UINT32 summary_bit = CTZ64(summary);
            UINT32 word = summary_index * 64u + summary_bit;
            uint64_t bits;
            summary &= summary - 1u;
            if (word >= d->sc->dirty_words) continue;
            bits = d->sc->scene.dirty_bits[word];
            while (bits) {
                UINT32 bit = CTZ64(bits);
                UINT32 slot = word * 64u + bit;
                bits &= bits - 1u;
                if (slot >= d->sc->used) continue;

                if (run_start == INVALID_SLOT) {
                    run_start = slot;
                    run_end = slot + 1u;
                    PackInstanceAndRadius(d, slot, map);
                } else if (slot <= run_end + 2u) {
                    while (run_end < slot) {
                        PackInstanceAndRadius(d, run_end, map);
                        ++run_end;
                    }
                    PackInstanceAndRadius(d, slot, map);
                    run_end = slot + 1u;
                } else {
                    RecordInstanceCopy(frame->list, d, 0, run_start, run_end);
                    run_start = slot;
                    run_end = slot + 1u;
                    PackInstanceAndRadius(d, slot, map);
                }
            }
            d->sc->scene.dirty_bits[word] = 0;
        }
        d->sc->scene.dirty_summary[summary_index] = 0;
    }
    if (run_start != INVALID_SLOT)
        RecordInstanceCopy(frame->list, d, 0, run_start, run_end);
    d->sc->dirty_count = 0;
}

static void UploadOrderData(DX *d, FrameResources *frame, UINT64 order_offset,
                            const UINT32 *order_src, int force_full)
{
    if (!d->order_buffer || !d->sc->render_count) {
        d->order_gpu_synced = 0;
        d->sc->order_full_dirty = 0;
        return;
    }
    if (!order_src) order_src = d->sc->render_order;
    if (force_full || d->sc->order_full_dirty || d->sc->render_count < d->order_gpu_synced) {
        memcpy(frame->mapped + order_offset, order_src,
               (size_t)d->sc->render_count * sizeof(UINT32));
        ID3D12GraphicsCommandList_CopyBufferRegion(frame->list, d->order_buffer,
                                                   0, frame->upload, order_offset,
                                                   (UINT64)d->sc->render_count * sizeof(UINT32));
        d->order_gpu_synced = d->sc->render_count;
        d->sc->order_full_dirty = 0;
    } else if (d->sc->render_count > d->order_gpu_synced) {
        UINT32 start = d->order_gpu_synced;
        UINT32 count = d->sc->render_count - start;
        memcpy(frame->mapped + order_offset + (size_t)start * sizeof(UINT32),
               order_src + start, (size_t)count * sizeof(UINT32));
        ID3D12GraphicsCommandList_CopyBufferRegion(frame->list, d->order_buffer,
                                                   (UINT64)start * sizeof(UINT32),
                                                   frame->upload,
                                                   order_offset + (UINT64)start * sizeof(UINT32),
                                                   (UINT64)count * sizeof(UINT32));
        d->order_gpu_synced = d->sc->render_count;
    }
}


/* ========================================================================= */
/* Rendering dei testi                                                        */
/*                                                                           */
/* Un solo draw instanziato: 4 vertici x glyph_used istanze. Il vertex shader */
/* legge il glifo, poi il record del testo proprietario (x, y, size, colore) */
/* e compone il quad: cambiare un testo costa 32 byte di upload, non N glifi. */
/* Il pixel shader ricostruisce il bordo dal campo di distanza (SDF).         */
/* ========================================================================= */
static const char HLSL_TEXT[] =
HLSL_MATERIAL_FIELDS
"struct T { float4 p; float4 c; };\n"
"struct G { uint s; float2 o; float2 g; uint a; uint b; uint z; float2 pivot; };\n"
"struct TEfx { float ow; uint oc; float sdx; float sdy; uint sc; float ss; float p0; float p1; };\n"
"StructuredBuffer<T> TX : register(t0);\n"
"StructuredBuffer<G> GL : register(t1);\n"
"Texture2D<float> AT : register(t2);\n"
"StructuredBuffer<TEfx> FX : register(t3);\n"
"SamplerState SM : register(s0);\n"
"cbuffer C : register(b0) { float4 k; uint base_instance; uint pad; float2 camT; float4 camXY; };\n"
"struct V {\n"
"    MATERIAL_FIELD float4 p : SV_Position; float2 uv : TEXCOORD0; float4 c : COLOR;\n"
"    nointerpolation uint ef : TEXCOORD1; nointerpolation float4 uvb : TEXCOORD2;\n"
"    nointerpolation float4 sd : TEXCOORD3; nointerpolation uint oc : TEXCOORD4; nointerpolation uint sc : TEXCOORD5;\n"
"};\n"
"float4 UnpackRgba8(uint v) { return float4((v & 0xFFu) / 255.0, ((v >> 8) & 0xFFu) / 255.0, ((v >> 16) & 0xFFu) / 255.0, ((v >> 24) & 0xFFu) / 255.0); }\n"
"V VSText(uint v : SV_VertexID, uint i : SV_InstanceID)\n"
"{\n"
"    G g = GL[base_instance + i]; V o; MATERIAL_SET(o, 0)\n"
"    o.ef = 0u; o.uvb = 0; o.sd = 0; o.oc = 0u; o.sc = 0u;\n"
"    if (g.s & 0x80000000u) { o.p = float4(0, 0, 2, 1); o.uv = 0; o.c = 0; return o; }\n"
"    T t = TX[g.s]; uint mf = (uint)t.p.w; MATERIAL_SET(o, mf & 1u)\n"
"    float2 u = float2(v & 1, v >> 1);\n"
"    float2 a = float2(g.a & 0xFFFFu, g.a >> 16);\n"
"    float2 b = float2(g.b & 0xFFFFu, g.b >> 16);\n"
"    float2 uv_lo = a / k.zw; float2 uv_hi = b / k.zw;\n"
"    float2 pos_lo = g.o; float2 pos_sz = g.g;\n"
"    float2 uv_out_lo = uv_lo; float2 uv_out_hi = uv_hi;\n"
"    if (mf & 4u) {\n"
"        TEfx fx = FX[g.s];\n"
"        float inv_sz = 1.0 / max(t.p.z, 1e-4);\n"
"        float2 uv_per_px = (uv_hi - uv_lo) / max(g.g * max(t.p.z, 1e-4), 1e-4);\n"
"        float pad_px = (fx.sc != 0u) ? (max(abs(fx.sdx), abs(fx.sdy)) + 2.0) : 0.0;\n"
"        float pad_em = pad_px * inv_sz;\n"
"        float2 pad_uv = pad_px * uv_per_px;\n"
"        pos_lo -= pad_em; pos_sz += pad_em * 2.0;\n"
"        uv_out_lo -= pad_uv; uv_out_hi += pad_uv;\n"
"        o.ef = 1u; o.uvb = float4(uv_lo, uv_hi);\n"
"        o.sd = float4(fx.sdx * uv_per_px.x, fx.sdy * uv_per_px.y, fx.ow, fx.ss);\n"
"        o.oc = fx.oc; o.sc = fx.sc;\n"
"    }\n"
"    float angle = asfloat(g.z);\n"
"    float2 local = (pos_lo + u * pos_sz - g.pivot) * t.p.z;\n"
"    float sn = sin(angle), cs = cos(angle);\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 p = t.p.xy + g.pivot * t.p.z + rotated;\n"
"    if ((mf & 2u) == 0u) p = p.x * camXY.xy + p.y * camXY.zw + camT;\n"
"    o.p = float4(p / k.xy * float2(2, -2) + float2(-1, 1), 0, 1);\n"
"    o.uv = lerp(uv_out_lo, uv_out_hi, u);\n"
"    o.c = t.c;\n"
"    return o;\n"
"}\n"
"float4 PSTextColor(V i)\n"
"{\n"
"    float2 suv_main = i.uv;\n"
"    float d = AT.Sample(SM, suv_main);\n"
"    float w = max(fwidth(d), 0.0001);\n"
"    if (i.ef != 0u) {\n"
"        if (i.uv.x < i.uvb.x || i.uv.y < i.uvb.y || i.uv.x > i.uvb.z || i.uv.y > i.uvb.w) d = 0.0;\n"
"        float a_fill = smoothstep(0.75 - w, 0.75 + w, d);\n"
"        float4 acc = float4(0, 0, 0, 0);\n"
"        if (i.sc != 0u) {\n"
"            float2 suv = i.uv - i.sd.xy;\n"
"            float ds = (suv.x < i.uvb.x || suv.y < i.uvb.y || suv.x > i.uvb.z || suv.y > i.uvb.w) ? 0.0 : AT.Sample(SM, suv);\n"
"            float sw = max(w, i.sd.w);\n"
"            float4 shc = UnpackRgba8(i.sc);\n"
"            float a_sh = smoothstep(0.75 - sw, 0.75 + sw, ds) * shc.a;\n"
"            acc = float4(shc.rgb * a_sh, a_sh);\n"
"        }\n"
"        if (i.sd.z > 0.0 && i.oc != 0u) {\n"
"            float th = max(0.05, 0.75 - i.sd.z);\n"
"            float4 oc = UnpackRgba8(i.oc);\n"
"            float a_out = smoothstep(th - w, th + w, d) * oc.a;\n"
"            acc = float4(oc.rgb * a_out, a_out) + acc * (1.0 - a_out);\n"
"        }\n"
"        float a_fg = i.c.a * a_fill;\n"
"        float4 out_pm = float4(i.c.rgb * a_fg, a_fg) + acc * (1.0 - a_fg);\n"
"        if (out_pm.a <= 0.0001) return float4(0, 0, 0, 0);\n"
"        return float4(out_pm.rgb / out_pm.a, out_pm.a);\n"
"    }\n"
"    float a = smoothstep(0.75 - w, 0.75 + w, d);\n"
"    return float4(i.c.rgb, i.c.a * a);\n"
"}\n"
HLSL_MATERIAL_PIXEL("PSText");

static const char HLSL_TEXT_EXTRUDE[] =
HLSL_MATERIAL_FIELDS
"struct T { float4 p; float4 c; };\n"
"struct G { uint s; float2 o; float2 g; uint a; uint b; uint z; float2 pivot; };\n"
"struct E { float height; float lean_x; float shade_front; float shade_side; float bevel; float pad; };\n"
"StructuredBuffer<T> TX : register(t0);\n"
"StructuredBuffer<G> GL : register(t1);\n"
"Texture2D<float> AT : register(t2);\n"
"StructuredBuffer<E> Extrudes : register(t3);\n"
"SamplerState SM : register(s0);\n"
"cbuffer C : register(b0) { float4 k; uint base_instance; uint pad; float2 camT; float4 camXY; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float2 uv : TEXCOORD0; float4 c : COLOR; nointerpolation float3 ex : TEXCOORD1; };\n"
"V VSTextExtrude(uint v : SV_VertexID, uint i : SV_InstanceID)\n"
"{\n"
"    G g = GL[base_instance + i]; V o; MATERIAL_SET(o, 0)\n"
"    if (g.s & 0x80000000u) { o.p = float4(2, 2, 2, 1); o.uv = 0; o.c = 0; o.ex = 0; return o; }\n"
"    T t = TX[g.s]; E ex = Extrudes[g.s]; uint mf = (uint)t.p.w; MATERIAL_SET(o, mf & 1u)\n"
"    static const uint qmap[6] = { 0u, 1u, 2u, 2u, 1u, 3u };\n"
"    uint slice = v / 6u; uint kv = qmap[v % 6u];\n"
"    uint needed = (ex.height > 0.001) ? min(23u, max(1u, (uint)ceil(max(ex.height, abs(ex.lean_x))))) : 0u;\n"
"    uint start_slice = 23u - needed;\n"
"    if (slice < start_slice) { o.p = float4(2, 2, 2, 1); o.uv = 0; o.c = 0; o.ex = 0; return o; }\n"
"    float ft = (needed > 0u) ? (float(slice - start_slice) / float(needed)) : 1.0;\n"
"    float2 u = float2(kv & 1u, kv >> 1u);\n"
"    float angle = asfloat(g.z);\n"
"    float2 local = (g.o + u * g.g - g.pivot) * t.p.z;\n"
"    float sn = sin(angle), cs = cos(angle);\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 delta = float2(ex.lean_x, -ex.height);\n"
"    float2 p = t.p.xy + g.pivot * t.p.z + rotated + delta * ft;\n"
"    if ((mf & 2u) == 0u) p = p.x * camXY.xy + p.y * camXY.zw + camT;\n"
"    o.p = float4(p / k.xy * float2(2, -2) + float2(-1, 1), 0, 1);\n"
"    float2 a = float2(g.a & 0xFFFFu, g.a >> 16);\n"
"    float2 b = float2(g.b & 0xFFFFu, g.b >> 16);\n"
"    o.uv = lerp(a, b, u) / k.zw;\n"
"    o.c = t.c;\n"
"    float dn = max(length(delta), 1e-4); float sw = abs(delta.x / dn) * 0.7;\n"
"    float sh = lerp(ex.shade_front, ex.shade_side, sw) * lerp(0.76, 1.0, ft);\n"
"    o.ex = float3((needed > 0u && slice == 23u) ? ex.bevel : sh, (slice == 23u) ? 1.0 : 0.0, (needed > 0u) ? 1.0 : 0.0);\n"
"    return o;\n"
"}\n"
"float4 PSTextExtrudeColor(V i)\n"
"{\n"
"    float d = AT.Sample(SM, i.uv);\n"
"    float w = max(fwidth(d), 0.0001);\n"
"    float a = smoothstep(0.75 - w, 0.75 + w, d);\n"
"    float3 rgb = i.c.rgb;\n"
"    if (i.ex.z > 0.5) {\n"
"        if (i.ex.y < 0.5) rgb = saturate(rgb * i.ex.x);\n"
"        else if (i.ex.x > 0.001) {\n"
"            float rim = smoothstep(0.88, 0.75, d) * saturate(i.ex.x);\n"
"            rgb = saturate(rgb * (1.0 + rim * 0.45) + rim * 0.40);\n"
"        }\n"
"    }\n"
"    return float4(rgb, i.c.a * a);\n"
"}\n"
HLSL_MATERIAL_PIXEL("PSTextExtrude");

static void Transition(ID3D12GraphicsCommandList *list, ID3D12Resource *res,
                       D3D12_RESOURCE_STATES from, D3D12_RESOURCE_STATES to)
{
    D3D12_RESOURCE_BARRIER b;
    memset(&b, 0, sizeof(b));
    b.Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
    b.Transition.pResource = res;
    b.Transition.Subresource = D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;
    b.Transition.StateBefore = from;
    b.Transition.StateAfter = to;
    ID3D12GraphicsCommandList_ResourceBarrier(list, 1, &b);
}

static HRESULT CreateTextPipeline(DX *d, int mrt_only)
{
    HRESULT hr = S_OK;
    ID3DBlob *signature = NULL, *errors = NULL, *vs = NULL, *ps = NULL;
    D3D12_ROOT_PARAMETER params[TEXT_ROOT_PARAMS];
    D3D12_DESCRIPTOR_RANGE range;
    D3D12_STATIC_SAMPLER_DESC sampler;
    D3D12_ROOT_SIGNATURE_DESC rs_desc;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso;
    D3D12_DESCRIPTOR_HEAP_DESC heap_desc;

    if (!mrt_only) {
        memset(params, 0, sizeof(params));
        memset(&range, 0, sizeof(range));
        memset(&sampler, 0, sizeof(sampler));
        range.RangeType = D3D12_DESCRIPTOR_RANGE_TYPE_SRV;
        range.NumDescriptors = 1;
        range.BaseShaderRegister = 2;
        range.OffsetInDescriptorsFromTableStart = D3D12_DESCRIPTOR_RANGE_OFFSET_APPEND;
        params[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        params[0].Constants.Num32BitValues = 12;
        params[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[1].Descriptor.ShaderRegister = 0;
        params[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[2].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[2].Descriptor.ShaderRegister = 1;
        params[2].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[3].ParameterType = D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
        params[3].DescriptorTable.NumDescriptorRanges = 1;
        params[3].DescriptorTable.pDescriptorRanges = &range;
        params[3].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
        params[4].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[4].Descriptor.ShaderRegister = 3;
        params[4].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        sampler.Filter = D3D12_FILTER_MIN_MAG_LINEAR_MIP_POINT;
        sampler.AddressU = sampler.AddressV = sampler.AddressW = D3D12_TEXTURE_ADDRESS_MODE_CLAMP;
        sampler.ComparisonFunc = D3D12_COMPARISON_FUNC_ALWAYS;
        sampler.MaxLOD = D3D12_FLOAT32_MAX;
        sampler.ShaderRegister = 0;
        sampler.ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;

        memset(&rs_desc, 0, sizeof(rs_desc));
        rs_desc.NumParameters = TEXT_ROOT_PARAMS;
        rs_desc.pParameters = params;
        rs_desc.NumStaticSamplers = 1;
        rs_desc.pStaticSamplers = &sampler;
        hr = D3D12SerializeRootSignature(&rs_desc, D3D_ROOT_SIGNATURE_VERSION_1,
                                         &signature, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = ID3D12Device_CreateRootSignature(d->device, 0,
                ID3D10Blob_GetBufferPointer(signature), ID3D10Blob_GetBufferSize(signature),
                &IID_ID3D12RootSignature, (void **)&d->text_root);
        if (FAILED(hr)) goto done;

        hr = PbeD3DCompile(HLSL_TEXT, sizeof(HLSL_TEXT) - 1u, NULL, NULL, NULL, "VSText",
                        "vs_5_0", D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &vs, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = PbeD3DCompile(HLSL_TEXT, sizeof(HLSL_TEXT) - 1u, NULL, NULL, NULL, "PSText",
                        "ps_5_0", D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &ps, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
    } else if (!d->text_root) {
        return E_UNEXPECTED;
    }

    memset(&pso, 0, sizeof(pso));
    pso.pRootSignature = d->text_root;
    if (!mrt_only) {
        pso.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
        pso.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
        pso.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
        pso.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    }
    pso.BlendState.RenderTarget[0].BlendEnable = TRUE;
    pso.BlendState.RenderTarget[0].SrcBlend = D3D12_BLEND_SRC_ALPHA;
    pso.BlendState.RenderTarget[0].DestBlend = D3D12_BLEND_INV_SRC_ALPHA;
    pso.BlendState.RenderTarget[0].BlendOp = D3D12_BLEND_OP_ADD;
    pso.BlendState.RenderTarget[0].SrcBlendAlpha = D3D12_BLEND_ONE;
    pso.BlendState.RenderTarget[0].DestBlendAlpha = D3D12_BLEND_INV_SRC_ALPHA;
    pso.BlendState.RenderTarget[0].BlendOpAlpha = D3D12_BLEND_OP_ADD;
    pso.BlendState.RenderTarget[0].RenderTargetWriteMask = D3D12_COLOR_WRITE_ENABLE_ALL;
    pso.SampleMask = UINT_MAX;
    pso.RasterizerState.FillMode = D3D12_FILL_MODE_SOLID;
    pso.RasterizerState.CullMode = D3D12_CULL_MODE_NONE;
    pso.RasterizerState.DepthClipEnable = TRUE;
    pso.DepthStencilState.DepthFunc = D3D12_COMPARISON_FUNC_ALWAYS;
    pso.PrimitiveTopologyType = D3D12_PRIMITIVE_TOPOLOGY_TYPE_TRIANGLE;
    pso.NumRenderTargets = 1;
    pso.RTVFormats[0] = DXGI_FORMAT_R8G8B8A8_UNORM;
    pso.SampleDesc.Count = 1;
    hr = CreateScenePso(d, &pso, HLSL_TEXT, sizeof(HLSL_TEXT)-1u, "VSText", "PSText", "vs_5_0", "ps_5_0", &d->text_pipeline, &d->text_pipeline_mrt, mrt_only);
    if (FAILED(hr)) goto done;
    hr = CreateSceneBlendPsos(d, &pso, 0, HLSL_TEXT, sizeof(HLSL_TEXT)-1u, "VSText", "PSText", "vs_5_0", "ps_5_0", d->text_pipeline_blend, d->text_pipeline_blend_mrt, mrt_only);
    if (FAILED(hr) || mrt_only) goto done;

    memset(&heap_desc, 0, sizeof(heap_desc));
    heap_desc.Type = D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV;
    heap_desc.NumDescriptors = 1;
    heap_desc.Flags = D3D12_DESCRIPTOR_HEAP_FLAG_SHADER_VISIBLE;
    hr = ID3D12Device_CreateDescriptorHeap(d->device, &heap_desc,
            &IID_ID3D12DescriptorHeap, (void **)&d->srv_heap);
    if (FAILED(hr)) goto done;
    if (!d->text_effect_dummy) {
        uint8_t *m = NULL;
        D3D12_RANGE nr = {0, 0};
        hr = CreateBufferResource(d, PBE_TEXT_EFFECT_BYTES, D3D12_HEAP_TYPE_UPLOAD,
                                  D3D12_RESOURCE_STATE_GENERIC_READ, &d->text_effect_dummy);
        if (SUCCEEDED(hr) && SUCCEEDED(ID3D12Resource_Map(d->text_effect_dummy, 0, &nr, (void **)&m))) {
            memset(m, 0, PBE_TEXT_EFFECT_BYTES);
            ID3D12Resource_Unmap(d->text_effect_dummy, 0, NULL);
        }
    }
done:
    if (signature) ID3D10Blob_Release(signature);
    if (errors) ID3D10Blob_Release(errors);
    if (vs) ID3D10Blob_Release(vs);
    if (ps) ID3D10Blob_Release(ps);
    return hr;
}

static HRESULT CreateTextExtrudePipeline(DX *d, int mrt_only)
{
    HRESULT hr = S_OK;
    ID3DBlob *signature = NULL, *errors = NULL, *vs = NULL, *ps = NULL;
    D3D12_ROOT_PARAMETER params[5];
    D3D12_DESCRIPTOR_RANGE range;
    D3D12_STATIC_SAMPLER_DESC sampler;
    D3D12_ROOT_SIGNATURE_DESC rs_desc;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso;

    if (!mrt_only) {
        memset(params, 0, sizeof(params));
        memset(&range, 0, sizeof(range));
        memset(&sampler, 0, sizeof(sampler));
        range.RangeType = D3D12_DESCRIPTOR_RANGE_TYPE_SRV;
        range.NumDescriptors = 1;
        range.BaseShaderRegister = 2;
        range.OffsetInDescriptorsFromTableStart = D3D12_DESCRIPTOR_RANGE_OFFSET_APPEND;
        params[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        params[0].Constants.Num32BitValues = 12;
        params[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[1].Descriptor.ShaderRegister = 0;
        params[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[2].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[2].Descriptor.ShaderRegister = 1;
        params[2].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[3].ParameterType = D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
        params[3].DescriptorTable.NumDescriptorRanges = 1;
        params[3].DescriptorTable.pDescriptorRanges = &range;
        params[3].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
        params[4].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[4].Descriptor.ShaderRegister = 3;
        params[4].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[4].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[4].Descriptor.ShaderRegister = 3;
        params[4].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        sampler.Filter = D3D12_FILTER_MIN_MAG_LINEAR_MIP_POINT;
        sampler.AddressU = sampler.AddressV = sampler.AddressW = D3D12_TEXTURE_ADDRESS_MODE_CLAMP;
        sampler.ComparisonFunc = D3D12_COMPARISON_FUNC_ALWAYS;
        sampler.MaxLOD = D3D12_FLOAT32_MAX;
        sampler.ShaderRegister = 0;
        sampler.ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;

        memset(&rs_desc, 0, sizeof(rs_desc));
        rs_desc.NumParameters = 5;
        rs_desc.pParameters = params;
        rs_desc.NumStaticSamplers = 1;
        rs_desc.pStaticSamplers = &sampler;
        hr = D3D12SerializeRootSignature(&rs_desc, D3D_ROOT_SIGNATURE_VERSION_1,
                                         &signature, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = ID3D12Device_CreateRootSignature(d->device, 0,
                ID3D10Blob_GetBufferPointer(signature), ID3D10Blob_GetBufferSize(signature),
                &IID_ID3D12RootSignature, (void **)&d->text_extrude_root);
        if (FAILED(hr)) goto done;

        hr = PbeD3DCompile(HLSL_TEXT_EXTRUDE, sizeof(HLSL_TEXT_EXTRUDE) - 1u, NULL, NULL, NULL,
                        "VSTextExtrude", "vs_5_0", D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &vs, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = PbeD3DCompile(HLSL_TEXT_EXTRUDE, sizeof(HLSL_TEXT_EXTRUDE) - 1u, NULL, NULL, NULL,
                        "PSTextExtrude", "ps_5_0", D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &ps, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
    } else if (!d->text_extrude_root) {
        return E_UNEXPECTED;
    }

    memset(&pso, 0, sizeof(pso));
    pso.pRootSignature = d->text_extrude_root;
    if (!mrt_only) {
        pso.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
        pso.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
        pso.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
        pso.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    }
    pso.BlendState.RenderTarget[0].BlendEnable = TRUE;
    pso.BlendState.RenderTarget[0].SrcBlend = D3D12_BLEND_SRC_ALPHA;
    pso.BlendState.RenderTarget[0].DestBlend = D3D12_BLEND_INV_SRC_ALPHA;
    pso.BlendState.RenderTarget[0].BlendOp = D3D12_BLEND_OP_ADD;
    pso.BlendState.RenderTarget[0].SrcBlendAlpha = D3D12_BLEND_ONE;
    pso.BlendState.RenderTarget[0].DestBlendAlpha = D3D12_BLEND_INV_SRC_ALPHA;
    pso.BlendState.RenderTarget[0].BlendOpAlpha = D3D12_BLEND_OP_ADD;
    pso.BlendState.RenderTarget[0].RenderTargetWriteMask = D3D12_COLOR_WRITE_ENABLE_ALL;
    pso.SampleMask = UINT_MAX;
    pso.RasterizerState.FillMode = D3D12_FILL_MODE_SOLID;
    pso.RasterizerState.CullMode = D3D12_CULL_MODE_NONE;
    pso.RasterizerState.DepthClipEnable = TRUE;
    pso.DepthStencilState.DepthFunc = D3D12_COMPARISON_FUNC_ALWAYS;
    pso.PrimitiveTopologyType = D3D12_PRIMITIVE_TOPOLOGY_TYPE_TRIANGLE;
    pso.NumRenderTargets = 1;
    pso.RTVFormats[0] = DXGI_FORMAT_R8G8B8A8_UNORM;
    pso.SampleDesc.Count = 1;
    hr = CreateScenePso(d, &pso, HLSL_TEXT_EXTRUDE, sizeof(HLSL_TEXT_EXTRUDE) - 1u,
                        "VSTextExtrude", "PSTextExtrude", "vs_5_0", "ps_5_0",
                        &d->text_extrude_pipeline, &d->text_extrude_pipeline_mrt, mrt_only);
done:
    if (signature) ID3D10Blob_Release(signature);
    if (errors) ID3D10Blob_Release(errors);
    if (vs) ID3D10Blob_Release(vs);
    if (ps) ID3D10Blob_Release(ps);
    return hr;
}

static HRESULT EnsureTextExtrudeGpu(DX *d, FrameResources *f, UINT32 need_slots, int *resized)
{
    HRESULT hr;
    UINT32 old_cap = d->gpu_text_extrude_capacity;
    if (resized) *resized = 0;
    if (!d->text_extrude_pipeline) {
        hr = CreateTextExtrudePipeline(d, 0);
        if (FAILED(hr)) return hr;
    } else if (d->lighting_enabled && !d->text_extrude_pipeline_mrt) {
        hr = CreateTextExtrudePipeline(d, 1);
        if (FAILED(hr)) return hr;
    }
    if (need_slots > old_cap || (!d->text_extrude_buffer && need_slots)) {
        UINT32 ncap = DesiredCapacity(need_slots, old_cap);
        ID3D12Resource *nb = NULL;
        if (!ncap) ncap = need_slots;
        UINT64 bytes = (UINT64)ncap * sizeof(PbeExtrude);
        if (bytes / sizeof(PbeExtrude) != (UINT64)ncap) return E_OUTOFMEMORY;
        hr = CreateBufferResource(d, bytes, D3D12_HEAP_TYPE_DEFAULT,
                                  D3D12_RESOURCE_STATE_COPY_DEST, &nb);
        if (FAILED(hr)) return hr;
        RetireResource(d, d->text_extrude_buffer, 0);
        d->text_extrude_buffer = nb;
        d->gpu_text_extrude_capacity = ncap;
        d->text_extrude_state = D3D12_RESOURCE_STATE_COPY_DEST;
        if (resized) *resized = 1;
    }
    if (d->gpu_text_extrude_capacity && f &&
        (!f->text_extrude_upload || f->text_extrude_upload_capacity < d->gpu_text_extrude_capacity)) {
        UINT32 ucap = d->gpu_text_extrude_capacity;
        UINT64 ubytes = (UINT64)ucap * sizeof(PbeExtrude);
        ID3D12Resource *nu = NULL;
        uint8_t *mp = NULL;
        D3D12_RANGE no_read = {0, 0};
        if (ubytes / sizeof(PbeExtrude) != (UINT64)ucap) return E_OUTOFMEMORY;
        hr = CreateBufferResource(d, ubytes, D3D12_HEAP_TYPE_UPLOAD,
                                  D3D12_RESOURCE_STATE_GENERIC_READ, &nu);
        if (FAILED(hr)) return hr;
        hr = ID3D12Resource_Map(nu, 0, &no_read, (void **)&mp);
        if (FAILED(hr)) { ID3D12Resource_Release(nu); return hr; }
        RetireResource(d, f->text_extrude_upload, f->text_extrude_mapped != NULL);
        f->text_extrude_upload = nu;
        f->text_extrude_mapped = mp;
        f->text_extrude_upload_capacity = ucap;
        if (resized) *resized = 1;
    }
    return S_OK;
}

static void ReleaseTextUploads(DX *d)
{
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        FrameResources *f = &d->frames[i];
        if (f->text_extrude_upload) {
            if (f->text_extrude_mapped) ID3D12Resource_Unmap(f->text_extrude_upload, 0, NULL);
            ID3D12Resource_Release(f->text_extrude_upload);
            f->text_extrude_upload = NULL; f->text_extrude_mapped = NULL;
            f->text_extrude_upload_capacity = 0u;
        }
        if (f->text_upload) {
            if (f->text_mapped) ID3D12Resource_Unmap(f->text_upload, 0, NULL);
            ID3D12Resource_Release(f->text_upload);
            f->text_upload = NULL; f->text_mapped = NULL;
        }
        if (f->atlas_upload) {
            if (f->atlas_mapped) ID3D12Resource_Unmap(f->atlas_upload, 0, NULL);
            ID3D12Resource_Release(f->atlas_upload);
            f->atlas_upload = NULL; f->atlas_mapped = NULL;
            f->atlas_upload_bytes = 0;
        }
    }
}

static void ReleaseTextGpu(DX *d)
{
    ReleaseTextUploads(d);
    for (UINT32 i = 0u; i < FRAME_COUNT; ++i) {
        FrameResources *f = &d->frames[i];
        if (f->text_effect_upload) {
            if (f->text_effect_mapped) ID3D12Resource_Unmap(f->text_effect_upload, 0, NULL);
            ID3D12Resource_Release(f->text_effect_upload);
            f->text_effect_upload = NULL;
            f->text_effect_mapped = NULL;
            f->text_effect_upload_capacity = 0u;
        }
    }
    if (d->text_effect_buffer) { ID3D12Resource_Release(d->text_effect_buffer); d->text_effect_buffer = NULL; }
    if (d->text_effect_dummy) { ID3D12Resource_Release(d->text_effect_dummy); d->text_effect_dummy = NULL; }
    d->gpu_text_effect_capacity = 0u;
    d->text_effect_state = D3D12_RESOURCE_STATE_COPY_DEST;
    if (d->text_extrude_buffer) { ID3D12Resource_Release(d->text_extrude_buffer); d->text_extrude_buffer = NULL; }
    if (d->text_extrude_pipeline) { ID3D12PipelineState_Release(d->text_extrude_pipeline); d->text_extrude_pipeline = NULL; }
    if (d->text_extrude_pipeline_mrt) { ID3D12PipelineState_Release(d->text_extrude_pipeline_mrt); d->text_extrude_pipeline_mrt = NULL; }
    if (d->text_extrude_root) { ID3D12RootSignature_Release(d->text_extrude_root); d->text_extrude_root = NULL; }
    d->gpu_text_extrude_capacity = 0u;
    d->text_extrude_state = D3D12_RESOURCE_STATE_COPY_DEST;
    d->text_extrude_active = 0;
    if (d->text_buffer) { ID3D12Resource_Release(d->text_buffer); d->text_buffer = NULL; }
    if (d->glyph_buffer) { ID3D12Resource_Release(d->glyph_buffer); d->glyph_buffer = NULL; }
    if (d->atlas_tex) { ID3D12Resource_Release(d->atlas_tex); d->atlas_tex = NULL; }
    if (d->srv_heap) { ID3D12DescriptorHeap_Release(d->srv_heap); d->srv_heap = NULL; }
    ReleaseBlendPsos(d->text_pipeline_blend, d->text_pipeline_blend_mrt);
    if (d->text_pipeline) { ID3D12PipelineState_Release(d->text_pipeline); d->text_pipeline = NULL; }
    if (d->text_pipeline_mrt) { ID3D12PipelineState_Release(d->text_pipeline_mrt); d->text_pipeline_mrt = NULL; }
    if (d->text_root) { ID3D12RootSignature_Release(d->text_root); d->text_root = NULL; }
    d->gpu_text_capacity = d->gpu_glyph_capacity = 0;
    d->gpu_atlas_w = d->gpu_atlas_h = 0;
}

static HRESULT EnsureTextEffectGpu(DX *d, FrameResources *f, UINT32 need_rec, int *resized)
{
    HRESULT hr = S_OK;
    *resized = 0;
    if (!need_rec) return S_OK;
    if (d->gpu_text_effect_capacity < need_rec || !d->text_effect_buffer) {
        UINT32 cap = NextPowerOfTwo(need_rec);
        ID3D12Resource *nb = NULL;
        if (!cap) cap = need_rec;
        hr = CreateBufferResource(d, (UINT64)cap * PBE_TEXT_EFFECT_BYTES,
                                  D3D12_HEAP_TYPE_DEFAULT,
                                  D3D12_RESOURCE_STATE_COPY_DEST, &nb);
        if (FAILED(hr)) return hr;
        RetireResource(d, d->text_effect_buffer, 0);
        d->text_effect_buffer = nb;
        d->gpu_text_effect_capacity = cap;
        d->text_effect_state = D3D12_RESOURCE_STATE_COPY_DEST;
        *resized = 1;
    }
    if (f->text_effect_upload_capacity < need_rec || !f->text_effect_upload) {
        UINT32 cap = NextPowerOfTwo(need_rec);
        ID3D12Resource *nu = NULL;
        uint8_t *nm = NULL;
        D3D12_RANGE nr = {0, 0};
        if (!cap) cap = need_rec;
        hr = CreateBufferResource(d, (UINT64)cap * PBE_TEXT_EFFECT_BYTES,
                                  D3D12_HEAP_TYPE_UPLOAD,
                                  D3D12_RESOURCE_STATE_GENERIC_READ, &nu);
        if (FAILED(hr)) return hr;
        hr = ID3D12Resource_Map(nu, 0, &nr, (void **)&nm);
        if (FAILED(hr)) { ID3D12Resource_Release(nu); return hr; }
        if (f->text_effect_upload) {
            if (f->text_effect_mapped) ID3D12Resource_Unmap(f->text_effect_upload, 0, NULL);
            ID3D12Resource_Release(f->text_effect_upload);
        }
        f->text_effect_upload = nu;
        f->text_effect_mapped = nm;
        f->text_effect_upload_capacity = cap;
    }
    return S_OK;
}

/* Ricrea record + glifi con le nuove capacita' (dopo aver svuotato la GPU). */
static HRESULT ResizeTextBuffers(DX *d, UINT32 rec_cap, UINT32 glyph_cap)
{
    HRESULT hr = S_OK;
    ID3D12Resource *new_rec = NULL, *new_glyph = NULL;
    FrameResources up[FRAME_COUNT];
    UINT64 rec_bytes = (UINT64)rec_cap * PBE_TEXT_RECORD_BYTES;
    UINT64 glyph_off = (rec_bytes + 255u) & ~UINT64_C(255);
    UINT64 total = glyph_off + (UINT64)glyph_cap * PBE_TEXT_GLYPH_BYTES;
    memset(up, 0, sizeof(up));
    if (rec_cap) {
        hr = CreateBufferResource(d, rec_bytes, D3D12_HEAP_TYPE_DEFAULT,
                                  D3D12_RESOURCE_STATE_COPY_DEST, &new_rec);
        if (FAILED(hr)) goto fail;
    }
    if (glyph_cap) {
        hr = CreateBufferResource(d, (UINT64)glyph_cap * PBE_TEXT_GLYPH_BYTES,
                                  D3D12_HEAP_TYPE_DEFAULT,
                                  D3D12_RESOURCE_STATE_COPY_DEST, &new_glyph);
        if (FAILED(hr)) goto fail;
    }
    for (UINT32 i = 0; i < FRAME_COUNT && total; ++i) {
        D3D12_RANGE no_read = {0, 0};
        hr = CreateBufferResource(d, total, D3D12_HEAP_TYPE_UPLOAD,
                                  D3D12_RESOURCE_STATE_GENERIC_READ, &up[i].text_upload);
        if (FAILED(hr)) goto fail;
        hr = ID3D12Resource_Map(up[i].text_upload, 0, &no_read, (void **)&up[i].text_mapped);
        if (FAILED(hr)) goto fail;
    }
    /* Nuove risorse pronte: ritira le vecchie alla fence corrente (le bande d'atlas restano). */
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        FrameResources *f = &d->frames[i];
        ID3D12Resource *old_up = f->text_upload;
        int unmap = f->text_mapped != NULL;
        f->text_upload = up[i].text_upload;
        f->text_mapped = up[i].text_mapped;
        up[i].text_upload = NULL; up[i].text_mapped = NULL;
        RetireResource(d, old_up, unmap);
    }
    RetireResource(d, d->text_buffer, 0);
    RetireResource(d, d->glyph_buffer, 0);
    d->text_buffer = new_rec;
    d->glyph_buffer = new_glyph;
    d->gpu_text_capacity = rec_cap;
    d->gpu_glyph_capacity = glyph_cap;
    d->text_state = d->glyph_state = D3D12_RESOURCE_STATE_COPY_DEST;
    return S_OK;
fail:
    if (new_rec) ID3D12Resource_Release(new_rec);
    if (new_glyph) ID3D12Resource_Release(new_glyph);
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        if (up[i].text_upload) {
            if (up[i].text_mapped) ID3D12Resource_Unmap(up[i].text_upload, 0, NULL);
            ID3D12Resource_Release(up[i].text_upload);
        }
    }
    return hr;
}

static HRESULT EnsureTextBuffers(DX *d, UINT32 need_rec, UINT32 need_glyph, int *resized)
{
    UINT32 old_rec = d->gpu_text_capacity, old_glyph = d->gpu_glyph_capacity;
    UINT32 new_rec = DesiredCapacityMin(need_rec, old_rec, d->reserve_text_records);
    UINT32 new_glyph = DesiredCapacityMin(need_glyph, old_glyph, d->reserve_text_glyphs);
    HRESULT hr;
    *resized = 0;
    if ((need_rec && !new_rec) || (need_glyph && !new_glyph)) return E_OUTOFMEMORY;
    if (new_rec == old_rec && new_glyph == old_glyph) return S_OK;
    hr = ResizeTextBuffers(d, new_rec, new_glyph);
    if (FAILED(hr) && new_rec <= old_rec && new_glyph <= old_glyph) return S_OK;
    if (SUCCEEDED(hr)) *resized = 1;
    return hr;
}

/* (Ri)crea la texture dell'atlas quando la scena Text l'ha fatto crescere. */
static HRESULT EnsureAtlasTexture(DX *d, UINT32 w, UINT32 h, int *resized)
{
    D3D12_HEAP_PROPERTIES hp;
    D3D12_RESOURCE_DESC rd;
    D3D12_SHADER_RESOURCE_VIEW_DESC sv;
    D3D12_CPU_DESCRIPTOR_HANDLE handle;
    ID3D12Resource *tex = NULL;
    HRESULT hr;
    *resized = 0;
    if (!w || !h) {
        if (d->atlas_tex) {
            if (!WaitAll(d)) {
                HRESULT e = GetLastHRESULT(d);
                return FAILED(e) ? e : E_FAIL;
            }
            ID3D12Resource_Release(d->atlas_tex);
            d->atlas_tex = NULL;
        }
        d->gpu_atlas_w = 0u;
        d->gpu_atlas_h = 0u;
        d->atlas_state = D3D12_RESOURCE_STATE_COPY_DEST;
        return S_OK;
    }
    if (w == d->gpu_atlas_w && h == d->gpu_atlas_h) return S_OK;
    if (!WaitAll(d)) {
        HRESULT e = GetLastHRESULT(d);
        return FAILED(e) ? e : E_FAIL;
    }
    memset(&hp, 0, sizeof(hp));
    memset(&rd, 0, sizeof(rd));
    hp.Type = D3D12_HEAP_TYPE_DEFAULT;
    hp.CreationNodeMask = 1;
    hp.VisibleNodeMask = 1;
    rd.Dimension = D3D12_RESOURCE_DIMENSION_TEXTURE2D;
    rd.Width = w;
    rd.Height = h;
    rd.DepthOrArraySize = 1;
    rd.MipLevels = 1;
    rd.Format = DXGI_FORMAT_R8_UNORM;
    rd.SampleDesc.Count = 1;
    rd.Layout = D3D12_TEXTURE_LAYOUT_UNKNOWN;
    hr = ID3D12Device_CreateCommittedResource(d->device, &hp, D3D12_HEAP_FLAG_NONE, &rd,
            D3D12_RESOURCE_STATE_COPY_DEST, NULL, &IID_ID3D12Resource, (void **)&tex);
    if (FAILED(hr)) return hr;
    memset(&sv, 0, sizeof(sv));
    sv.Format = DXGI_FORMAT_R8_UNORM;
    sv.ViewDimension = D3D12_SRV_DIMENSION_TEXTURE2D;
    sv.Shader4ComponentMapping = D3D12_DEFAULT_SHADER_4_COMPONENT_MAPPING;
    sv.Texture2D.MipLevels = 1;
    handle.ptr = ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->srv_heap).ptr;
    ID3D12Device_CreateShaderResourceView(d->device, tex, &sv, handle);
    if (d->atlas_tex) ID3D12Resource_Release(d->atlas_tex);
    d->atlas_tex = tex;
    d->gpu_atlas_w = w;
    d->gpu_atlas_h = h;
    d->atlas_state = D3D12_RESOURCE_STATE_COPY_DEST;
    *resized = 1;
    return S_OK;
}

static HRESULT EnsureAtlasUpload(DX *d, FrameResources *f, UINT64 bytes)
{
    D3D12_RANGE no_read = {0, 0};
    UINT64 size = 1u << 20;
    HRESULT hr;
    if (f->atlas_upload_bytes >= bytes) return S_OK;
    while (size < bytes) size <<= 1;
    if (f->atlas_upload) {               /* la fence del frame e' gia' attesa */
        if (f->atlas_mapped) ID3D12Resource_Unmap(f->atlas_upload, 0, NULL);
        ID3D12Resource_Release(f->atlas_upload);
        f->atlas_upload = NULL; f->atlas_mapped = NULL; f->atlas_upload_bytes = 0;
    }
    hr = CreateBufferResource(d, size, D3D12_HEAP_TYPE_UPLOAD,
                              D3D12_RESOURCE_STATE_GENERIC_READ, &f->atlas_upload);
    if (FAILED(hr)) return hr;
    hr = ID3D12Resource_Map(f->atlas_upload, 0, &no_read, (void **)&f->atlas_mapped);
    if (FAILED(hr)) {
        ID3D12Resource_Release(f->atlas_upload);
        f->atlas_upload = NULL; f->atlas_mapped = NULL;
        return hr;
    }
    f->atlas_upload_bytes = size;
    return S_OK;
}

static void PackTextRecord(const PbeTextScene *t, UINT32 slot, uint8_t *dst)
{
    float v[8];
    v[0] = t->x[slot]; v[1] = t->y[slot]; v[2] = t->size[slot]; v[3] = t->material[slot];
    v[4] = t->r[slot]; v[5] = t->g[slot]; v[6] = t->b[slot]; v[7] = t->a[slot];
    memcpy(dst, v, PBE_TEXT_RECORD_BYTES);
}

/* Record GPU {x, y, size, 0, r, g, b, a} per gli slot [first, end): 4 slot per
   iterazione con una trasposizione SSE2 4x4 (baseline x86-64), invece di un
   gather scalare per record. Stessa filosofia di PackOffsetXY: la DLL prepara
   direttamente la memoria upload, scritta in sequenza e mai riletta. */
static void PackTextRecords(const PbeTextScene *t, UINT32 first, UINT32 end, uint8_t *map)
{
    UINT32 s = first;
    for (; s + 4u <= end; s += 4u) {
        __m128 a0 = _mm_loadu_ps(t->x + s), a1 = _mm_loadu_ps(t->y + s);
        __m128 a2 = _mm_loadu_ps(t->size + s), a3 = _mm_loadu_ps(t->material + s);
        __m128 b0 = _mm_loadu_ps(t->r + s), b1 = _mm_loadu_ps(t->g + s);
        __m128 b2 = _mm_loadu_ps(t->b + s), b3 = _mm_loadu_ps(t->a + s);
        float *dst = (float *)(map + (size_t)s * PBE_TEXT_RECORD_BYTES);
        _MM_TRANSPOSE4_PS(a0, a1, a2, a3);
        _MM_TRANSPOSE4_PS(b0, b1, b2, b3);
        _mm_storeu_ps(dst,      a0); _mm_storeu_ps(dst + 4,  b0);
        _mm_storeu_ps(dst + 8,  a1); _mm_storeu_ps(dst + 12, b1);
        _mm_storeu_ps(dst + 16, a2); _mm_storeu_ps(dst + 20, b2);
        _mm_storeu_ps(dst + 24, a3); _mm_storeu_ps(dst + 28, b3);
    }
    for (; s < end; ++s)
        PackTextRecord(t, s, map + (size_t)s * PBE_TEXT_RECORD_BYTES);
}

static void RecordTextRecordCopy(ID3D12GraphicsCommandList *list, DX *d,
                                 FrameResources *f, UINT32 first, UINT32 end)
{
    UINT64 offset = (UINT64)first * PBE_TEXT_RECORD_BYTES;
    UINT64 bytes = (UINT64)(end - first) * PBE_TEXT_RECORD_BYTES;
    if (bytes)
        ID3D12GraphicsCommandList_CopyBufferRegion(list, d->text_buffer, offset,
                                                   f->text_upload, offset, bytes);
}

/*
 * Prepara i testi per il frame: compattazione, capacita' GPU, upload selettivo
 * di record / glifi / bande d'atlas. Niente viene ricaricato se non e' cambiato.
 * Ritorna *glyph_draw = istanze da disegnare (0 = nessun testo).
 */
static HRESULT TextPrepare(DX *d, FrameResources *f, UINT32 *glyph_draw)
{
    PbeTextScene *t = d->tx;
    ID3D12GraphicsCommandList *list = f->list;
    HRESULT hr;
    UINT64 glyph_off;
    *glyph_draw = 0;

    for (;;) {
        UINT32 need_rec, need_glyph, aw, ah;
        int buf_resized = 0, tex_resized = 0, ext_resized = 0, fx_resized = 0, want_ext = 0, want_fx = 0;
        EnterCriticalSection(&t->lock);
        if (t->generation != d->tx_gen) {
            d->tx_gen = t->generation;
            t->record_full_dirty = 1;
            t->glyph_full_dirty = 1;
            t->atlas_full_dirty = 1;
            if (t->extrude_count) t->extrude_dirty = 1;
            if (t->effect_count) t->effect_dirty = 1;
        }
        PbeTextCompact(t);
        need_rec = t->used; need_glyph = t->glyph_used;
        aw = t->atlas_w; ah = t->atlas_h;
        want_ext = t->extrude_count != 0u && need_rec != 0u;
        want_fx = t->effect_count != 0u && t->effects != NULL && need_rec != 0u;
        LeaveCriticalSection(&t->lock);

        hr = EnsureTextBuffers(d, need_rec, need_glyph, &buf_resized);
        if (SUCCEEDED(hr)) hr = EnsureAtlasTexture(d, aw, ah, &tex_resized);
        if (SUCCEEDED(hr) && want_ext)
            hr = EnsureTextExtrudeGpu(d, f, need_rec, &ext_resized);
        if (SUCCEEDED(hr) && want_fx)
            hr = EnsureTextEffectGpu(d, f, need_rec, &fx_resized);
        if (FAILED(hr)) {
            EnterCriticalSection(&t->lock);
            t->record_full_dirty = t->glyph_full_dirty = t->atlas_full_dirty = 1;
            if (want_ext) t->extrude_dirty = 1;
            if (want_fx) t->effect_dirty = 1;
            LeaveCriticalSection(&t->lock);
            return hr;
        }
        EnterCriticalSection(&t->lock);
        if (buf_resized) {
            t->record_full_dirty = d->gpu_text_capacity != 0;
            t->glyph_full_dirty = d->gpu_glyph_capacity != 0;
        }
        if (ext_resized) t->extrude_dirty = 1;
        if (fx_resized) t->effect_dirty = 1;
        if (tex_resized) t->atlas_full_dirty = 1;
        PbeTextCompact(t);
        want_ext = t->extrude_count != 0u && t->used != 0u;
        want_fx = t->effect_count != 0u && t->effects != NULL && t->used != 0u;
        if (t->used <= d->gpu_text_capacity && t->glyph_used <= d->gpu_glyph_capacity &&
            t->atlas_w == d->gpu_atlas_w && t->atlas_h == d->gpu_atlas_h &&
            (!want_ext || (d->text_extrude_buffer && d->text_extrude_pipeline &&
                           d->gpu_text_extrude_capacity >= t->used &&
                           f->text_extrude_upload &&
                           f->text_extrude_upload_capacity >= t->used)) &&
            (!want_fx || (d->text_effect_buffer &&
                          d->gpu_text_effect_capacity >= t->used &&
                          f->text_effect_upload &&
                          f->text_effect_upload_capacity >= t->used)))
            break;
        LeaveCriticalSection(&t->lock);
    }

    d->rollback_text_state = d->text_state;
    d->rollback_glyph_state = d->glyph_state;
    d->rollback_atlas_state = d->atlas_state;
    d->rollback_text_extrude_state = d->text_extrude_state;
    d->rollback_text_effect_state = d->text_effect_state;
    d->rollback_text_valid = 1;
    d->text_extrude_active = (t->extrude_count != 0u && d->text_extrude_pipeline && d->text_extrude_buffer) ? 1 : 0;

    glyph_off = (((UINT64)d->gpu_text_capacity * PBE_TEXT_RECORD_BYTES) + 255u) &
                ~UINT64_C(255);

    /* --- record per-testo ------------------------------------------------ */
    if (d->text_buffer && (t->record_full_dirty || t->dirty_count)) {
        uint8_t *map = f->text_mapped;
        if (d->text_state != D3D12_RESOURCE_STATE_COPY_DEST) {
            Transition(list, d->text_buffer, d->text_state, D3D12_RESOURCE_STATE_COPY_DEST);
            d->text_state = D3D12_RESOURCE_STATE_COPY_DEST;
        }
        if (t->record_full_dirty ||
            (t->count && (uint64_t)t->dirty_count * 3u > t->count)) {
            PackTextRecords(t, 0, t->used, map);
            RecordTextRecordCopy(list, d, f, 0, t->used);
            if (t->dirty_words && t->dirty_bits)
                memset(t->dirty_bits, 0, (size_t)t->dirty_words * sizeof(uint64_t));
        } else {
            UINT32 run_start = INVALID_SLOT, run_end = 0;
            for (UINT32 w = 0; w < t->dirty_words; ++w) {
                uint64_t bits = t->dirty_bits[w];
                while (bits) {
                    UINT32 slot = w * 64u + CTZ64(bits);
                    bits &= bits - 1u;
                    if (slot >= t->used) continue;
                    if (run_start == INVALID_SLOT) {
                        run_start = slot; run_end = slot + 1u;
                    } else if (slot <= run_end + 2u) {
                        /* unisce piccoli buchi: meno copie, stessi dati */
                        for (UINT32 g = run_end; g < slot; ++g)
                            PackTextRecord(t, g, map + (size_t)g * PBE_TEXT_RECORD_BYTES);
                        run_end = slot + 1u;
                    } else {
                        RecordTextRecordCopy(list, d, f, run_start, run_end);
                        run_start = slot; run_end = slot + 1u;
                    }
                    PackTextRecord(t, slot, map + (size_t)slot * PBE_TEXT_RECORD_BYTES);
                }
                t->dirty_bits[w] = 0;
            }
            if (run_start != INVALID_SLOT)
                RecordTextRecordCopy(list, d, f, run_start, run_end);
        }
        t->dirty_count = 0;
        t->record_full_dirty = 0;
        Transition(list, d->text_buffer, D3D12_RESOURCE_STATE_COPY_DEST,
                   D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE);
        d->text_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
    }

    /* --- glifi: solo l'intervallo toccato -------------------------------- */
    if (d->glyph_buffer && (t->glyph_full_dirty || t->glyph_dirty_hi > t->glyph_dirty_lo)) {
        UINT32 lo = 0, hi = t->glyph_used;
        if (!t->glyph_full_dirty) {
            lo = t->glyph_dirty_lo;
            if (t->glyph_dirty_hi < hi) hi = t->glyph_dirty_hi;
        }
        if (hi > lo) {
            if (d->glyph_state != D3D12_RESOURCE_STATE_COPY_DEST) {
                Transition(list, d->glyph_buffer, d->glyph_state,
                           D3D12_RESOURCE_STATE_COPY_DEST);
                d->glyph_state = D3D12_RESOURCE_STATE_COPY_DEST;
            }
            memcpy(f->text_mapped + glyph_off + (size_t)lo * PBE_TEXT_GLYPH_BYTES,
                   t->glyphs + lo, (size_t)(hi - lo) * PBE_TEXT_GLYPH_BYTES);
            ID3D12GraphicsCommandList_CopyBufferRegion(list, d->glyph_buffer,
                (UINT64)lo * PBE_TEXT_GLYPH_BYTES, f->text_upload,
                glyph_off + (UINT64)lo * PBE_TEXT_GLYPH_BYTES,
                (UINT64)(hi - lo) * PBE_TEXT_GLYPH_BYTES);
            Transition(list, d->glyph_buffer, D3D12_RESOURCE_STATE_COPY_DEST,
                       D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE);
            d->glyph_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
        }
        t->glyph_dirty_lo = UINT32_MAX;
        t->glyph_dirty_hi = 0;
        t->glyph_full_dirty = 0;
    }

    /* --- atlas: solo la fascia di righe nuova ---------------------------- */
    if (d->atlas_tex && t->atlas &&
        (t->atlas_full_dirty || t->atlas_dirty_y1 > t->atlas_dirty_y0)) {
        UINT32 y0 = 0, y1 = t->atlas_h, w = t->atlas_w;
        D3D12_TEXTURE_COPY_LOCATION dst, src;
        UINT64 bytes;
        if (!t->atlas_full_dirty) {
            y0 = t->atlas_dirty_y0;
            if (t->atlas_dirty_y1 < y1) y1 = t->atlas_dirty_y1;
        }
        bytes = (UINT64)(y1 - y0) * w;
        hr = EnsureAtlasUpload(d, f, bytes);
        if (FAILED(hr)) {
            d->text_state = d->rollback_text_state;
            d->glyph_state = d->rollback_glyph_state;
            d->atlas_state = d->rollback_atlas_state;
            t->record_full_dirty = t->glyph_full_dirty = t->atlas_full_dirty = 1;
            LeaveCriticalSection(&t->lock);
            return hr;
        }
        memcpy(f->atlas_mapped, t->atlas + (size_t)y0 * w, (size_t)bytes);
        if (d->atlas_state != D3D12_RESOURCE_STATE_COPY_DEST) {
            Transition(list, d->atlas_tex, d->atlas_state, D3D12_RESOURCE_STATE_COPY_DEST);
            d->atlas_state = D3D12_RESOURCE_STATE_COPY_DEST;
        }
        memset(&dst, 0, sizeof(dst));
        memset(&src, 0, sizeof(src));
        dst.pResource = d->atlas_tex;
        dst.Type = D3D12_TEXTURE_COPY_TYPE_SUBRESOURCE_INDEX;
        src.pResource = f->atlas_upload;
        src.Type = D3D12_TEXTURE_COPY_TYPE_PLACED_FOOTPRINT;
        src.PlacedFootprint.Offset = 0;
        src.PlacedFootprint.Footprint.Format = DXGI_FORMAT_R8_UNORM;
        src.PlacedFootprint.Footprint.Width = w;
        src.PlacedFootprint.Footprint.Height = y1 - y0;
        src.PlacedFootprint.Footprint.Depth = 1;
        src.PlacedFootprint.Footprint.RowPitch = w;   /* w e' multiplo di 256 */
        ID3D12GraphicsCommandList_CopyTextureRegion(list, &dst, 0, y0, 0, &src, NULL);
        t->atlas_dirty_y0 = UINT32_MAX;
        t->atlas_dirty_y1 = 0;
        t->atlas_full_dirty = 0;
    }
    if (d->atlas_tex && d->atlas_state == D3D12_RESOURCE_STATE_COPY_DEST) {
        Transition(list, d->atlas_tex, D3D12_RESOURCE_STATE_COPY_DEST,
                   D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE);
        d->atlas_state = D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE;
    }
    if (d->text_extrude_active && t->extrude && t->used &&
        f->text_extrude_mapped && f->text_extrude_upload) {
        if (t->extrude_dirty) {
            UINT32 copy_cnt = t->used;
            if (copy_cnt > t->extrude_capacity) copy_cnt = t->extrude_capacity;
            if (copy_cnt > d->gpu_text_extrude_capacity) copy_cnt = d->gpu_text_extrude_capacity;
            if (d->text_extrude_state != D3D12_RESOURCE_STATE_COPY_DEST) {
                Transition(list, d->text_extrude_buffer, d->text_extrude_state,
                           D3D12_RESOURCE_STATE_COPY_DEST);
                d->text_extrude_state = D3D12_RESOURCE_STATE_COPY_DEST;
            }
            if (copy_cnt) {
                memcpy(f->text_extrude_mapped, t->extrude,
                       (size_t)copy_cnt * sizeof(PbeExtrude));
                ID3D12GraphicsCommandList_CopyBufferRegion(
                    list, d->text_extrude_buffer, 0, f->text_extrude_upload, 0,
                    (UINT64)copy_cnt * sizeof(PbeExtrude));
            }
            Transition(list, d->text_extrude_buffer, D3D12_RESOURCE_STATE_COPY_DEST,
                       D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE);
            d->text_extrude_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
            t->extrude_dirty = 0;
        } else if (d->text_extrude_state != D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE) {
            Transition(list, d->text_extrude_buffer, d->text_extrude_state,
                       D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE);
            d->text_extrude_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
        }
    }
    if (t->effect_count && t->effects && t->used && d->text_effect_buffer &&
        f->text_effect_mapped && f->text_effect_upload) {
        if (t->effect_dirty) {
            UINT32 copy_cnt = t->used;
            if (copy_cnt > t->effect_capacity) copy_cnt = t->effect_capacity;
            if (copy_cnt > d->gpu_text_effect_capacity) copy_cnt = d->gpu_text_effect_capacity;
            if (d->text_effect_state != D3D12_RESOURCE_STATE_COPY_DEST) {
                Transition(list, d->text_effect_buffer, d->text_effect_state,
                           D3D12_RESOURCE_STATE_COPY_DEST);
                d->text_effect_state = D3D12_RESOURCE_STATE_COPY_DEST;
            }
            if (copy_cnt) {
                memcpy(f->text_effect_mapped, t->effects,
                       (size_t)copy_cnt * PBE_TEXT_EFFECT_BYTES);
                ID3D12GraphicsCommandList_CopyBufferRegion(
                    list, d->text_effect_buffer, 0, f->text_effect_upload, 0,
                    (UINT64)copy_cnt * PBE_TEXT_EFFECT_BYTES);
            }
            Transition(list, d->text_effect_buffer, D3D12_RESOURCE_STATE_COPY_DEST,
                       D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE);
            d->text_effect_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
            t->effect_dirty = 0;
        } else if (d->text_effect_state != D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE) {
            Transition(list, d->text_effect_buffer, d->text_effect_state,
                       D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE);
            d->text_effect_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
        }
    }
    if (d->z_order_active) {
        if (!t->z_nonzero_count && !t->blend_nonzero_count && !t->clip_nonzero_count && !d->y_sort_enabled) {
            if (t->glyph_used && !ZDrawPushEx(d, 0, 0.0f, PBE_Z_TEXT, 0u, t->glyph_used, 0u, 0u, 0u)) {
                LeaveCriticalSection(&t->lock);
                return E_OUTOFMEMORY;
            }
        } else {
            for (UINT32 i = 0; i < t->render_count; ++i) {
                UINT32 slot = t->render_order[i];
                float sy;
                if (slot == INVALID_SLOT || !t->live[slot] || !t->glyph_count[slot]) continue;
                sy = ((((uint32_t)t->material[slot]) & 2u) != 0u) ? 0.0f
                    : (t->y[slot] + t->size[slot]);
                if (!ZDrawPushEx(d, t->z_index[slot], sy, PBE_Z_TEXT,
                                 t->glyph_first[slot], t->glyph_count[slot], i,
                                 SceneSlotBlend(t->blend_mode, t->blend_capacity, slot),
                                 SceneSlotClip(t->clip_id, t->clip_capacity, slot))) {
                    LeaveCriticalSection(&t->lock);
                    return E_OUTOFMEMORY;
                }
            }
        }
    }
    *glyph_draw = t->glyph_used;
    LeaveCriticalSection(&t->lock);
    return S_OK;
}

static void RecordTextDraw(DX *d, ID3D12GraphicsCommandList *list,
                           UINT32 start, UINT32 glyph_draw,
                           int32_t z, const float *cam_gpu,
                           uint8_t blend_mode, uint16_t clip_id,
                           PbeCmdStateCache *cache)
{
    uint32_t k[12] = {0};
    D3D12_GPU_DESCRIPTOR_HANDLE table;
    int extruded = (d->text_extrude_active && d->text_extrude_root &&
                    d->text_extrude_pipeline && d->text_extrude_buffer);
    ID3D12RootSignature *rs = extruded ? d->text_extrude_root : d->text_root;
    ID3D12PipelineState *pso;
    ID3D12Resource *fx_res = (d->tx && d->tx->effect_count && d->text_effect_buffer)
        ? d->text_effect_buffer : d->text_effect_dummy;
    const float *cam = cam_gpu ? cam_gpu : d->cam_gpu;
    int is_layer = (cam != d->cam_gpu);
    int heap_changed, root_changed, cam_changed;
    if (!glyph_draw || !d->text_buffer || !d->glyph_buffer || !d->atlas_tex ||
        !d->text_pipeline)
        return;
    pso = extruded
        ? (d->lighting_enabled ? d->text_extrude_pipeline_mrt : d->text_extrude_pipeline)
        : PickBlendPso(d->text_pipeline, d->text_pipeline_mrt,
                       d->text_pipeline_blend, d->text_pipeline_blend_mrt,
                       blend_mode, d->lighting_enabled);
    table.ptr = ID3D12DescriptorHeap_GetGPUDescriptorHandleForHeapStart(d->srv_heap).ptr;
    heap_changed = (!cache || cache->srv_heap != d->srv_heap);
    root_changed = (!cache || cache->root_sig != rs);
    cam_changed = (!cache || cache->has_layer_cam != is_layer || (is_layer && cache->last_z != z));
    if (heap_changed) {
        ID3D12GraphicsCommandList_SetDescriptorHeaps(list, 1, &d->srv_heap);
        if (cache) cache->srv_heap = d->srv_heap;
    }
    if (!cache || !cache->viewport_set) {
        ID3D12GraphicsCommandList_RSSetViewports(list, 1, &d->viewport);
        if (cache) { cache->viewport_set = 1; cache->clip_id = UINT16_MAX; }
    }
    ApplyClipScissor(d, list, clip_id, cache);
    CmdSetTopology(list, cache, extruded ? D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST
                                         : D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
    if (root_changed || cam_changed) {
        float aw = (float)d->gpu_atlas_w, ah = (float)d->gpu_atlas_h;
        memcpy(&k[0], &d->viewport_size[0], sizeof(float));
        memcpy(&k[1], &d->viewport_size[1], sizeof(float));
        memcpy(&k[2], &aw, sizeof(float));
        memcpy(&k[3], &ah, sizeof(float));
        k[4] = start;
        k[5] = 0u;
        memcpy(&k[6], &cam[4], 2u * sizeof(float));
        memcpy(&k[8], &cam[0], 4u * sizeof(float));
        if (root_changed)
            ID3D12GraphicsCommandList_SetGraphicsRootSignature(list, rs);
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 12, k, 0);
        if (root_changed) {
            ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                list, 1, ID3D12Resource_GetGPUVirtualAddress(d->text_buffer));
            ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                list, 2, ID3D12Resource_GetGPUVirtualAddress(d->glyph_buffer));
            ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 3, table);
            if (extruded) {
                ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                    list, 4, ID3D12Resource_GetGPUVirtualAddress(d->text_extrude_buffer));
            } else if (fx_res) {
                ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                    list, 4, ID3D12Resource_GetGPUVirtualAddress(fx_res));
            }
            if (cache) cache->root_sig = rs;
        } else if (heap_changed) {
            ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 3, table);
        }
    } else {
        if (heap_changed)
            ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 3, table);
        if (!extruded && fx_res)
            ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                list, 4, ID3D12Resource_GetGPUVirtualAddress(fx_res));
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstant(list, 0, start, 4u);
    }
    if (cache) {
        cache->last_kind = PBE_Z_TEXT;
        cache->last_z = z;
        cache->has_layer_cam = is_layer;
    }
    CmdSetPso(list, cache, pso);
    ID3D12GraphicsCommandList_DrawInstanced(list, extruded ? 144u : 4u, glyph_draw, 0u, 0u);
    if (extruded && !cache)
        ID3D12GraphicsCommandList_IASetPrimitiveTopology(list, D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
}

static void RecordRectZDraw(DX *d, ID3D12GraphicsCommandList *list,
                            UINT32 start, UINT32 count,
                            const float *constants, UINT32 constant_count,
                            int extruded, int32_t z, const float *cam_gpu,
                            uint8_t blend_mode, uint16_t clip_id,
                            PbeCmdStateCache *cache)
{
    uint32_t c[14] = {0};
    UINT32 base_idx = (constant_count >= 12u) ? 5u : 3u;
    ID3D12RootSignature *rs;
    ID3D12PipelineState *pso;
    const float *cam = cam_gpu ? cam_gpu : d->cam_gpu;
    int is_layer = (cam != d->cam_gpu);
    int root_changed, cam_changed;
    if (!count || !d->instance_buffer || !d->order_buffer) return;
    if (extruded && (!d->extrude_root || !d->extrude_pipeline || !d->extrude_buffer))
        extruded = 0;
    rs = extruded ? d->extrude_root : d->root_signature;
    pso = extruded
        ? (d->lighting_enabled ? d->extrude_pipeline_mrt : d->extrude_pipeline)
        : PickBlendPso(d->pipeline, d->pipeline_mrt,
                       d->pipeline_blend, d->pipeline_blend_mrt,
                       blend_mode, d->lighting_enabled);
    if (!cache || !cache->viewport_set) {
        ID3D12GraphicsCommandList_RSSetViewports(list, 1, &d->viewport);
        if (cache) { cache->viewport_set = 1; cache->clip_id = UINT16_MAX; }
    }
    ApplyClipScissor(d, list, clip_id, cache);
    root_changed = (!cache || cache->root_sig != rs);
    cam_changed = (!cache || cache->has_layer_cam != is_layer || (is_layer && cache->last_z != z));
    CmdSetTopology(list, cache, extruded ? D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST
                                         : D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
    if (root_changed || cam_changed) {
        memcpy(c, constants, (size_t)constant_count * sizeof(uint32_t));
        c[base_idx] = start;
        if (base_idx >= 5u) {
            memcpy(&c[6], &cam[4], 2u * sizeof(float));
            memcpy(&c[8], &cam[0], 4u * sizeof(float));
        } else {
            memcpy(&c[4], &cam[0], 6u * sizeof(float));
        }
        if (root_changed)
            ID3D12GraphicsCommandList_SetGraphicsRootSignature(list, rs);
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(
            list, 0, constant_count, c, 0);
        if (root_changed) {
            ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                list, 1, ID3D12Resource_GetGPUVirtualAddress(d->instance_buffer));
            ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                list, 2, ID3D12Resource_GetGPUVirtualAddress(d->order_buffer));
            ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                list, 3, ID3D12Resource_GetGPUVirtualAddress(d->instance_buffer) +
                    (UINT64)d->gpu_instance_capacity * d->rect_bytes);
            ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                list, 4, ID3D12Resource_GetGPUVirtualAddress(d->instance_buffer) +
                    (UINT64)d->gpu_instance_capacity * (d->rect_bytes + sizeof(float)));
            if (extruded) {
                ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                    list, 5, ID3D12Resource_GetGPUVirtualAddress(d->extrude_buffer));
            }
            if (cache) cache->root_sig = rs;
        }
    } else {
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstant(
            list, 0, start, base_idx);
    }
    if (cache) {
        cache->last_kind = PBE_Z_RECT;
        cache->last_z = z;
        cache->has_layer_cam = is_layer;
    }
    CmdSetPso(list, cache, pso);
    ID3D12GraphicsCommandList_DrawInstanced(list, extruded ? 18u : 4u, count, 0u, 0u);
    if (extruded && !cache)
        ID3D12GraphicsCommandList_IASetPrimitiveTopology(list, D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
}

static void RecordRectFastDraw(DX *d, FrameResources *frame, UINT32 count,
                               int direct_instance_upload, int palette_mode,
                               int rounded_active, int border_active,
                               const float *rect_constants,
                               UINT32 rect_constant_count,
                               PbeCmdStateCache *cache)
{
    D3D12_VERTEX_BUFFER_VIEW instance_views[4];
    ID3D12Resource *instance_source;
    D3D12_GPU_VIRTUAL_ADDRESS instance_va;
    ID3D12PipelineState *pso;
    if (!count || !d->instance_buffer) return;
    CmdSetTopology(frame->list, cache, D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
    instance_source = direct_instance_upload ? frame->upload : d->instance_buffer;
    instance_va = ID3D12Resource_GetGPUVirtualAddress(instance_source);

    if (palette_mode && d->palette_pipeline) {
        const UINT stride_bytes = (UINT)((UINT64)count * sizeof(float));
        const UINT64 plane_bytes = (UINT64)d->gpu_instance_capacity * sizeof(float);
        instance_views[0].BufferLocation = instance_va;
        instance_views[0].SizeInBytes = stride_bytes;
        instance_views[0].StrideInBytes = sizeof(float);
        instance_views[1].BufferLocation = instance_va + plane_bytes;
        instance_views[1].SizeInBytes = stride_bytes;
        instance_views[1].StrideInBytes = sizeof(float);
        instance_views[2].BufferLocation = instance_va +
            (UINT64)d->gpu_instance_capacity * d->rect_bytes;
        instance_views[2].SizeInBytes = stride_bytes;
        instance_views[2].StrideInBytes = sizeof(float);
        ID3D12GraphicsCommandList_SetGraphicsRootSignature(
            frame->list, d->palette_root_signature);
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(
            frame->list, 0, rect_constant_count, rect_constants, 0);
        ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
            frame->list, 1, instance_va + plane_bytes * 2u);
        ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
            frame->list, 2, ID3D12Resource_GetGPUVirtualAddress(d->instance_buffer) +
                (UINT64)d->gpu_instance_capacity *
                (d->rect_bytes + sizeof(float)));
        ID3D12GraphicsCommandList_IASetVertexBuffers(frame->list, 0, 3, instance_views);
        pso = d->lighting_enabled
            ? (d->opaque_mode && !rounded_active && !border_active && d->palette_pipeline_opaque_mrt
               ? d->palette_pipeline_opaque_mrt : d->palette_pipeline_mrt)
            : (d->opaque_mode && !rounded_active && !border_active && d->palette_pipeline_opaque
               ? d->palette_pipeline_opaque : d->palette_pipeline);
        if (cache) { cache->root_sig = d->palette_root_signature; cache->last_kind = PBE_Z_RECT; }
        CmdSetPso(frame->list, cache, pso);
        ID3D12GraphicsCommandList_DrawInstanced(frame->list, 4u, count, 0u, 0u);
    } else if (d->fast_pipeline) {
        /* Percorso comune: un fetch IA per istanza, nessun indice GPU e
           nessun accesso StructuredBuffer ripetuto per i quattro vertici. */
        ID3D12GraphicsCommandList_SetGraphicsRootSignature(frame->list, d->fast_root_signature);
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(
            frame->list, 0, rect_constant_count, rect_constants, 0);
        ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
            frame->list, 1, ID3D12Resource_GetGPUVirtualAddress(d->instance_buffer) +
                (UINT64)d->gpu_instance_capacity *
                (d->rect_bytes + sizeof(float)));
        if (d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA) {
            const UINT stride_bytes = (UINT)((UINT64)count * sizeof(float));
            const UINT64 plane_bytes = (UINT64)d->gpu_instance_capacity * sizeof(float);
            instance_views[0].BufferLocation = instance_va;
            instance_views[0].SizeInBytes = stride_bytes;
            instance_views[0].StrideInBytes = sizeof(float);
            instance_views[1].BufferLocation = instance_va + plane_bytes;
            instance_views[1].SizeInBytes = stride_bytes;
            instance_views[1].StrideInBytes = sizeof(float);
            instance_views[2].BufferLocation = instance_va + plane_bytes * 2u;
            instance_views[2].SizeInBytes = stride_bytes;
            instance_views[2].StrideInBytes = sizeof(uint32_t);
            instance_views[3].BufferLocation = instance_va +
                (UINT64)d->gpu_instance_capacity * d->rect_bytes;
            instance_views[3].SizeInBytes = stride_bytes;
            instance_views[3].StrideInBytes = sizeof(float);
            ID3D12GraphicsCommandList_IASetVertexBuffers(frame->list, 0, 4, instance_views);
        } else {
            instance_views[0].BufferLocation = instance_va;
            instance_views[0].SizeInBytes = (UINT)((UINT64)d->gpu_instance_capacity * d->rect_bytes);
            instance_views[0].StrideInBytes = d->rect_bytes;
            instance_views[1].BufferLocation = instance_va +
                (UINT64)d->gpu_instance_capacity * d->rect_bytes;
            instance_views[1].SizeInBytes = (UINT)((UINT64)count * sizeof(float));
            instance_views[1].StrideInBytes = sizeof(float);
            ID3D12GraphicsCommandList_IASetVertexBuffers(frame->list, 0, 2, instance_views);
        }
        pso = d->lighting_enabled
            ? (d->opaque_mode && !rounded_active && !border_active && d->fast_pipeline_opaque_mrt
               ? d->fast_pipeline_opaque_mrt : d->fast_pipeline_mrt)
            : (d->opaque_mode && !rounded_active && !border_active && d->fast_pipeline_opaque
               ? d->fast_pipeline_opaque : d->fast_pipeline);
        if (cache) { cache->root_sig = d->fast_root_signature; cache->last_kind = PBE_Z_RECT; }
        CmdSetPso(frame->list, cache, pso);
        ID3D12GraphicsCommandList_DrawInstanced(frame->list, 4u, count, 0u, 0u);
    }
}

/* ========================================================================= */
/* Rendering delle linee (geometria tessellata nativa + copertura AA)        */
/* ========================================================================= */
static const char HLSL_LINE[] =
HLSL_MATERIAL_FIELDS
"struct LineV { float2 p; float cov; uint rgba; uint flags; uint pad; };\n"
"StructuredBuffer<LineV> Verts : register(t0);\n"
"cbuffer C : register(b0) { float2 s; uint base_vertex; uint pad; float4 camXY; float2 camT; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float4 c : COLOR0; float cov : TEXCOORD0; };\n"
"V VSLine(uint vid : SV_VertexID)\n"
"{\n"
"    LineV q = Verts[base_vertex + vid];\n"
"    V o; MATERIAL_SET(o, q.flags & 1u)\n"
"    float2 wp = q.p;\n"
"    if ((q.flags & 2u) == 0u) wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;\n"
"    o.p = float4(wp / s * float2(2.0, -2.0) + float2(-1.0, 1.0), 0.0, 1.0);\n"
"    uint c = q.rgba;\n"
"    o.c = float4(c & 255u, (c >> 8) & 255u, (c >> 16) & 255u, c >> 24) * (1.0 / 255.0);\n"
"    o.cov = q.cov;\n"
"    return o;\n"
"}\n"
"float4 PSLineColor(V i)\n"
"{\n"
"    float a = i.c.a * saturate(i.cov);\n"
"    if (a <= 0.0) discard;\n"
"    return float4(i.c.rgb, a);\n"
"}\n"
HLSL_MATERIAL_PIXEL("PSLine");

static const char HLSL_LINE_EXTRUDE[] =
HLSL_MATERIAL_FIELDS
"struct LineV { float2 p; float cov; uint rgba; uint flags; uint pad; };\n"
"StructuredBuffer<LineV> Verts : register(t0);\n"
"cbuffer C : register(b0) { float2 s; uint base_vertex; uint slice_count; float4 camXY; float2 camT; float ex_height; float ex_lean_x; float ex_shade_front; float ex_shade_side; float ex_bevel; float ex_pad; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float4 c : COLOR0; float cov : TEXCOORD0; nointerpolation float bevel : TEXCOORD1; };\n"
"V VSLineExtrude(uint vid : SV_VertexID, uint inst : SV_InstanceID)\n"
"{\n"
"    LineV q = Verts[base_vertex + vid];\n"
"    V o; MATERIAL_SET(o, q.flags & 1u)\n"
"    float denom = (slice_count > 1u) ? float(slice_count - 1u) : 1.0;\n"
"    float ft = (slice_count > 1u) ? (float(inst) / denom) : 1.0;\n"
"    float2 delta = float2(ex_lean_x, -ex_height);\n"
"    float2 wp = q.p + delta * ft;\n"
"    if ((q.flags & 2u) == 0u) wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;\n"
"    o.p = float4(wp / s * float2(2.0, -2.0) + float2(-1.0, 1.0), 0.0, 1.0);\n"
"    uint c = q.rgba;\n"
"    float4 col = float4(c & 255u, (c >> 8) & 255u, (c >> 16) & 255u, c >> 24) * (1.0 / 255.0);\n"
"    if (inst + 1u < slice_count) {\n"
"        float dn = max(length(delta), 1e-4); float sw = abs(delta.x / dn) * 0.7;\n"
"        float sh = lerp(ex_shade_front, ex_shade_side, sw) * lerp(0.76, 1.0, ft);\n"
"        col.rgb = saturate(col.rgb * sh);\n"
"        o.bevel = 0.0;\n"
"    } else {\n"
"        o.bevel = ex_bevel;\n"
"    }\n"
"    o.c = col;\n"
"    o.cov = q.cov;\n"
"    return o;\n"
"}\n"
"float4 PSLineExtrudeColor(V i)\n"
"{\n"
"    float a = i.c.a * saturate(i.cov);\n"
"    if (a <= 0.0) discard;\n"
"    float3 rgb = i.c.rgb;\n"
"    if (i.bevel > 0.001) {\n"
"        float rim = saturate(1.0 - i.cov) * saturate(i.bevel);\n"
"        rgb = saturate(rgb * (1.0 + rim * 0.45) + rim * 0.35);\n"
"    }\n"
"    return float4(rgb, a);\n"
"}\n"
HLSL_MATERIAL_PIXEL("PSLineExtrude");

static HRESULT CreateLineExtrudePipeline(DX *d, int mrt_only)
{
    HRESULT hr = S_OK;
    ID3DBlob *signature = NULL, *errors = NULL, *vs = NULL, *ps = NULL;
    D3D12_ROOT_PARAMETER params[2];
    D3D12_ROOT_SIGNATURE_DESC rs_desc;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso;

    if (!mrt_only) {
        memset(params, 0, sizeof(params));
        params[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        params[0].Constants.Num32BitValues = 16;
        params[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[1].Descriptor.ShaderRegister = 0;
        params[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;

        memset(&rs_desc, 0, sizeof(rs_desc));
        rs_desc.NumParameters = 2;
        rs_desc.pParameters = params;
        hr = D3D12SerializeRootSignature(&rs_desc, D3D_ROOT_SIGNATURE_VERSION_1,
                                         &signature, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = ID3D12Device_CreateRootSignature(d->device, 0,
                ID3D10Blob_GetBufferPointer(signature), ID3D10Blob_GetBufferSize(signature),
                &IID_ID3D12RootSignature, (void **)&d->line_extrude_root);
        if (FAILED(hr)) goto done;

        hr = PbeD3DCompile(HLSL_LINE_EXTRUDE, sizeof(HLSL_LINE_EXTRUDE) - 1u, NULL, NULL, NULL,
                        "VSLineExtrude", "vs_5_0", D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &vs, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = PbeD3DCompile(HLSL_LINE_EXTRUDE, sizeof(HLSL_LINE_EXTRUDE) - 1u, NULL, NULL, NULL,
                        "PSLineExtrude", "ps_5_0", D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &ps, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
    } else if (!d->line_extrude_root) {
        return E_UNEXPECTED;
    }

    RectPsoCommon(&pso, d->line_extrude_root);
    pso.PrimitiveTopologyType = D3D12_PRIMITIVE_TOPOLOGY_TYPE_TRIANGLE;
    if (!mrt_only) {
        pso.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
        pso.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
        pso.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
        pso.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    }
    hr = CreateScenePso(d, &pso, HLSL_LINE_EXTRUDE, sizeof(HLSL_LINE_EXTRUDE) - 1u,
                        "VSLineExtrude", "PSLineExtrude", "vs_5_0", "ps_5_0",
                        &d->line_extrude_pipeline, &d->line_extrude_pipeline_mrt, mrt_only);
done:
    if (signature) ID3D10Blob_Release(signature);
    if (errors) ID3D10Blob_Release(errors);
    if (vs) ID3D10Blob_Release(vs);
    if (ps) ID3D10Blob_Release(ps);
    return hr;
}

static HRESULT CreateLinePipeline(DX *d, int mrt_only)
{
    HRESULT hr = S_OK;
    ID3DBlob *signature = NULL, *errors = NULL, *vs = NULL, *ps = NULL;
    D3D12_ROOT_PARAMETER params[2];
    D3D12_ROOT_SIGNATURE_DESC rs_desc;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso;

    if (!mrt_only) {
        memset(params, 0, sizeof(params));
        params[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        params[0].Constants.Num32BitValues = 10;
        params[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[1].Descriptor.ShaderRegister = 0;
        params[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;

        memset(&rs_desc, 0, sizeof(rs_desc));
        rs_desc.NumParameters = 2;
        rs_desc.pParameters = params;
        hr = D3D12SerializeRootSignature(&rs_desc, D3D_ROOT_SIGNATURE_VERSION_1,
                                         &signature, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = ID3D12Device_CreateRootSignature(d->device, 0,
                ID3D10Blob_GetBufferPointer(signature), ID3D10Blob_GetBufferSize(signature),
                &IID_ID3D12RootSignature, (void **)&d->line_root);
        if (FAILED(hr)) goto done;

        hr = PbeD3DCompile(HLSL_LINE, sizeof(HLSL_LINE) - 1u, NULL, NULL, NULL, "VSLine",
                        "vs_5_0", D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &vs, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = PbeD3DCompile(HLSL_LINE, sizeof(HLSL_LINE) - 1u, NULL, NULL, NULL, "PSLine",
                        "ps_5_0", D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &ps, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
    } else if (!d->line_root) {
        return E_UNEXPECTED;
    }

    RectPsoCommon(&pso, d->line_root);
    if (!mrt_only) {
        pso.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
        pso.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
        pso.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
        pso.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    }
    hr = CreateScenePso(d, &pso, HLSL_LINE, sizeof(HLSL_LINE) - 1u, "VSLine",
                        "PSLine", "vs_5_0", "ps_5_0",
                        &d->line_pipeline, &d->line_pipeline_mrt, mrt_only);
    if (SUCCEEDED(hr))
        hr = CreateSceneBlendPsos(d, &pso, 0, HLSL_LINE, sizeof(HLSL_LINE) - 1u,
                                  "VSLine", "PSLine", "vs_5_0", "ps_5_0",
                                  d->line_pipeline_blend, d->line_pipeline_blend_mrt, mrt_only);
done:
    if (signature) ID3D10Blob_Release(signature);
    if (errors) ID3D10Blob_Release(errors);
    if (vs) ID3D10Blob_Release(vs);
    if (ps) ID3D10Blob_Release(ps);
    return hr;
}

static void ReleaseLineGpu(DX *d)
{
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        FrameResources *f = &d->frames[i];
        if (f->line_upload) {
            if (f->line_mapped) ID3D12Resource_Unmap(f->line_upload, 0, NULL);
            ID3D12Resource_Release(f->line_upload);
            f->line_upload = NULL; f->line_mapped = NULL;
            f->line_upload_capacity = 0u;
        }
    }
    if (d->line_vertex_buffer) {
        ID3D12Resource_Release(d->line_vertex_buffer);
        d->line_vertex_buffer = NULL;
    }
    free(d->line_runs); d->line_runs = NULL;
    d->line_run_count = d->line_run_cap = 0u;
    ReleaseBlendPsos(d->line_pipeline_blend, d->line_pipeline_blend_mrt);
    if (d->line_pipeline) { ID3D12PipelineState_Release(d->line_pipeline); d->line_pipeline = NULL; }
    if (d->line_pipeline_mrt) { ID3D12PipelineState_Release(d->line_pipeline_mrt); d->line_pipeline_mrt = NULL; }
    if (d->line_root) { ID3D12RootSignature_Release(d->line_root); d->line_root = NULL; }
    if (d->line_extrude_pipeline) { ID3D12PipelineState_Release(d->line_extrude_pipeline); d->line_extrude_pipeline = NULL; }
    if (d->line_extrude_pipeline_mrt) { ID3D12PipelineState_Release(d->line_extrude_pipeline_mrt); d->line_extrude_pipeline_mrt = NULL; }
    if (d->line_extrude_root) { ID3D12RootSignature_Release(d->line_extrude_root); d->line_extrude_root = NULL; }
    d->gpu_line_vertex_capacity = 0u;
    d->line_vertex_state = D3D12_RESOURCE_STATE_COPY_DEST;
}

static HRESULT EnsureLineUpload(DX *d, FrameResources *f, UINT32 needed_verts)
{
    D3D12_RANGE no_read = {0, 0};
    ID3D12Resource *next = NULL;
    uint8_t *mapped = NULL;
    UINT32 cap;
    HRESULT hr;
    if (!needed_verts) return S_OK;
    if (needed_verts <= f->line_upload_capacity) return S_OK;
    cap = NextPowerOfTwo(needed_verts);
    if (!cap || (UINT64)cap > PBE_LINE_MAX_VERTICES) cap = needed_verts;
    hr = CreateBufferResource(d, (UINT64)cap * PBE_LINE_VERTEX_BYTES,
                              D3D12_HEAP_TYPE_UPLOAD,
                              D3D12_RESOURCE_STATE_GENERIC_READ, &next);
    if (FAILED(hr)) return hr;
    hr = ID3D12Resource_Map(next, 0, &no_read, (void **)&mapped);
    if (FAILED(hr)) { ID3D12Resource_Release(next); return hr; }
    if (f->line_upload) {
        if (f->line_mapped) ID3D12Resource_Unmap(f->line_upload, 0, NULL);
        ID3D12Resource_Release(f->line_upload);
    }
    f->line_upload = next;
    f->line_mapped = mapped;
    f->line_upload_capacity = cap;
    return S_OK;
}

static HRESULT LinePrepare(DX *d, FrameResources *f)
{
    PbeLineScene *l = d->ln;
    ID3D12GraphicsCommandList *list = f->list;
    HRESULT hr = S_OK;
    UINT32 used;
    d->line_run_count = 0u;
    if (!l) return S_OK;
    if (l->extrude_count != 0u) {
        if (!d->line_extrude_pipeline) {
            hr = CreateLineExtrudePipeline(d, 0);
            if (FAILED(hr)) return hr;
        } else if (d->lighting_enabled && !d->line_extrude_pipeline_mrt) {
            hr = CreateLineExtrudePipeline(d, 1);
            if (FAILED(hr)) return hr;
        }
    }

    for (;;) {
        EnterCriticalSection(&l->lock);
        if (l->generation != d->ln_gen) {
            d->ln_gen = l->generation;
            l->vertex_full_dirty = 1;
            if (l->extrude_count) l->extrude_dirty = 1;
        }
        PbeLineCompact(l);
        used = l->vertex_used;
        if (used <= d->gpu_line_vertex_capacity)
            break;
        UINT32 new_cap = NextPowerOfTwo(used);
        ID3D12Resource *new_vb = NULL;
        if (!new_cap || new_cap > PBE_LINE_MAX_VERTICES) new_cap = used;
        LeaveCriticalSection(&l->lock);
        hr = CreateBufferResource(d, (UINT64)new_cap * PBE_LINE_VERTEX_BYTES,
                                  D3D12_HEAP_TYPE_DEFAULT,
                                  D3D12_RESOURCE_STATE_COPY_DEST,
                                  &new_vb);
        if (FAILED(hr)) {
            EnterCriticalSection(&l->lock);
            l->vertex_full_dirty = 1;
            LeaveCriticalSection(&l->lock);
            return hr;
        }
        RetireResource(d, d->line_vertex_buffer, 0);
        d->line_vertex_buffer = new_vb;
        d->gpu_line_vertex_capacity = new_cap;
        d->line_vertex_state = D3D12_RESOURCE_STATE_COPY_DEST;
        EnterCriticalSection(&l->lock);
        l->vertex_full_dirty = 1;
        LeaveCriticalSection(&l->lock);
    }

    d->rollback_line_vertex_state = d->line_vertex_state;
    d->rollback_line_valid = 1;

    if (used && (l->vertex_full_dirty || l->vertex_dirty_hi > l->vertex_dirty_lo)) {
        UINT32 lo = l->vertex_full_dirty ? 0u : l->vertex_dirty_lo;
        UINT32 hi = l->vertex_full_dirty ? used : (l->vertex_dirty_hi < used ? l->vertex_dirty_hi : used);
        if (hi > lo && d->line_vertex_buffer) {
            hr = EnsureLineUpload(d, f, hi);
            if (FAILED(hr)) { LeaveCriticalSection(&l->lock); return hr; }
            if (d->line_vertex_state != D3D12_RESOURCE_STATE_COPY_DEST) {
                Transition(list, d->line_vertex_buffer, d->line_vertex_state,
                           D3D12_RESOURCE_STATE_COPY_DEST);
                d->line_vertex_state = D3D12_RESOURCE_STATE_COPY_DEST;
            }
            memcpy(f->line_mapped + (size_t)lo * PBE_LINE_VERTEX_BYTES,
                   l->vertices + lo, (size_t)(hi - lo) * PBE_LINE_VERTEX_BYTES);
            ID3D12GraphicsCommandList_CopyBufferRegion(list, d->line_vertex_buffer,
                (UINT64)lo * PBE_LINE_VERTEX_BYTES, f->line_upload,
                (UINT64)lo * PBE_LINE_VERTEX_BYTES,
                (UINT64)(hi - lo) * PBE_LINE_VERTEX_BYTES);
            Transition(list, d->line_vertex_buffer, D3D12_RESOURCE_STATE_COPY_DEST,
                       D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE);
            d->line_vertex_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
        }
    } else if (d->line_vertex_buffer &&
               d->line_vertex_state != D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE) {
        Transition(list, d->line_vertex_buffer, d->line_vertex_state,
                   D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE);
        d->line_vertex_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
    }
    l->vertex_dirty_lo = UINT32_MAX;
    l->vertex_dirty_hi = 0u;
    l->vertex_full_dirty = 0;

    if (d->z_order_active) {
        for (UINT32 i = 0u; i < l->render_used; ++i) {
            UINT32 slot = l->render_order[i];
            float sy;
            if (slot == INVALID_SLOT || !l->live[slot] || !l->vtx_count[slot]) continue;
            sy = (l->material[slot] & PBE_LINE_FLAG_HUD) ? 0.0f
                : (l->y[slot] + l->h[slot]);
            if (!ZDrawPushEx(d, l->z_index[slot], sy, PBE_Z_LINE,
                             l->vtx_first[slot], l->vtx_count[slot], i,
                             SceneSlotBlend(l->blend_mode, l->blend_capacity, slot),
                             SceneSlotClip(l->clip_id, l->clip_capacity, slot))) {
                LeaveCriticalSection(&l->lock);
                return E_OUTOFMEMORY;
            }
            d->z_draw_items[d->z_draw_count - 1u].slot = slot;
        }
    } else {
        int no_merge = (l->extrude_count != 0u);
        for (UINT32 i = 0u; i < l->render_used; ++i) {
            UINT32 slot = l->render_order[i];
            UINT32 st, cnt;
            if (slot == INVALID_SLOT || !l->live[slot] || !l->vtx_count[slot]) continue;
            st = l->vtx_first[slot];
            cnt = l->vtx_count[slot];
            if (!no_merge && d->line_run_count &&
                d->line_runs[d->line_run_count - 1u].start +
                    d->line_runs[d->line_run_count - 1u].count == st) {
                d->line_runs[d->line_run_count - 1u].count += cnt;
            } else {
                if (d->line_run_count == d->line_run_cap) {
                    UINT32 ncap = d->line_run_cap ? d->line_run_cap * 2u : 64u;
                    LineDrawRun *nr = (LineDrawRun *)realloc(
                        d->line_runs, (size_t)ncap * sizeof(LineDrawRun));
                    if (!nr) { LeaveCriticalSection(&l->lock); return E_OUTOFMEMORY; }
                    d->line_runs = nr;
                    d->line_run_cap = ncap;
                }
                d->line_runs[d->line_run_count].start = st;
                d->line_runs[d->line_run_count].count = cnt;
                d->line_runs[d->line_run_count].slot = slot;
                ++d->line_run_count;
            }
        }
    }
    l->extrude_dirty = 0;
    l->render_pending = 0;
    LeaveCriticalSection(&l->lock);
    return S_OK;
}

static const PbeExtrude *LineSlotExtrude(const DX *d, UINT32 slot)
{
    const PbeLineScene *l = d->ln;
    if (!l || !l->extrude_count || !l->extrude || slot >= l->extrude_capacity) return NULL;
    return l->extrude[slot].height > 0.001f ? &l->extrude[slot] : NULL;
}

static UINT32 LineExtrudeSlices(const PbeExtrude *ex)
{
    float m = ex->height > fabsf(ex->lean_x) ? ex->height : fabsf(ex->lean_x);
    UINT32 n = (UINT32)ceilf(m);
    if (n < 1u) n = 1u;
    if (n > 23u) n = 23u;
    return 1u + n;
}

static void RecordLineDraw(DX *d, ID3D12GraphicsCommandList *list,
                           UINT32 start, UINT32 count, UINT32 slot,
                           int32_t z, const float *cam_gpu,
                           uint8_t blend_mode, uint16_t clip_id,
                           PbeCmdStateCache *cache)
{
    const PbeExtrude *ex = LineSlotExtrude(d, slot);
    const float *cam = cam_gpu ? cam_gpu : d->cam_gpu;
    int is_layer = (cam != d->cam_gpu);
    if (!count || !d->line_vertex_buffer || !d->line_pipeline) return;
    if (ex && d->line_extrude_pipeline && d->line_extrude_root) {
        uint32_t k[16] = {0};
        UINT32 slices = LineExtrudeSlices(ex);
        ID3D12PipelineState *pso = d->lighting_enabled ? d->line_extrude_pipeline_mrt : d->line_extrude_pipeline;
        int root_changed = (!cache || cache->root_sig != d->line_extrude_root);
        if (!cache || !cache->viewport_set) {
            ID3D12GraphicsCommandList_RSSetViewports(list, 1, &d->viewport);
            if (cache) { cache->viewport_set = 1; cache->clip_id = UINT16_MAX; }
        }
        ApplyClipScissor(d, list, clip_id, cache);
        CmdSetTopology(list, cache, D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
        memcpy(&k[0], &d->viewport_size[0], sizeof(float));
        memcpy(&k[1], &d->viewport_size[1], sizeof(float));
        k[2] = start;
        k[3] = slices;
        memcpy(&k[4], &cam[0], 6u * sizeof(float));
        memcpy(&k[10], &ex->height, 5u * sizeof(float));
        if (root_changed) {
            ID3D12GraphicsCommandList_SetGraphicsRootSignature(list, d->line_extrude_root);
            ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                list, 1, ID3D12Resource_GetGPUVirtualAddress(d->line_vertex_buffer));
            if (cache) cache->root_sig = d->line_extrude_root;
        }
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 16, k, 0);
        if (cache) {
            cache->last_kind = PBE_Z_LINE;
            cache->last_z = z;
            cache->has_layer_cam = is_layer;
        }
        CmdSetPso(list, cache, pso);
        ID3D12GraphicsCommandList_DrawInstanced(list, count, slices, 0u, 0u);
        if (!cache)
            ID3D12GraphicsCommandList_IASetPrimitiveTopology(list, D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
        return;
    }
    {
    uint32_t k[10] = {0};
    ID3D12PipelineState *pso;
    int root_changed, cam_changed;
    pso = PickBlendPso(d->line_pipeline, d->line_pipeline_mrt,
                       d->line_pipeline_blend, d->line_pipeline_blend_mrt,
                       blend_mode, d->lighting_enabled);
    root_changed = (!cache || cache->root_sig != d->line_root);
    cam_changed = (!cache || cache->has_layer_cam != is_layer || (is_layer && cache->last_z != z));
    if (!cache || !cache->viewport_set) {
        ID3D12GraphicsCommandList_RSSetViewports(list, 1, &d->viewport);
        if (cache) { cache->viewport_set = 1; cache->clip_id = UINT16_MAX; }
    }
    ApplyClipScissor(d, list, clip_id, cache);
    CmdSetTopology(list, cache, D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
    if (root_changed || cam_changed) {
        memcpy(&k[0], &d->viewport_size[0], sizeof(float));
        memcpy(&k[1], &d->viewport_size[1], sizeof(float));
        k[2] = start;
        k[3] = 0u;
        memcpy(&k[4], &cam[0], 6u * sizeof(float));
        if (root_changed)
            ID3D12GraphicsCommandList_SetGraphicsRootSignature(list, d->line_root);
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 10, k, 0);
        if (root_changed) {
            ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                list, 1, ID3D12Resource_GetGPUVirtualAddress(d->line_vertex_buffer));
            if (cache) cache->root_sig = d->line_root;
        }
    } else {
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstant(list, 0, start, 2u);
    }
    if (cache) {
        cache->last_kind = PBE_Z_LINE;
        cache->last_z = z;
        cache->has_layer_cam = is_layer;
    }
    CmdSetPso(list, cache, pso);
    ID3D12GraphicsCommandList_DrawInstanced(list, count, 1u, 0u, 0u);
    if (!cache)
        ID3D12GraphicsCommandList_IASetPrimitiveTopology(list, D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
    }
}

static void RecordLineAllRuns(DX *d, ID3D12GraphicsCommandList *list)
{
    uint32_t k[10] = {0};
    if (!d->line_run_count || !d->line_vertex_buffer || !d->line_pipeline) return;
    if (d->ln && d->ln->extrude_count) {
        PbeCmdStateCache cache;
        memset(&cache, 0, sizeof(cache));
        cache.topology = D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP;
        cache.last_kind = UINT32_MAX;
        for (UINT32 i = 0u; i < d->line_run_count; ++i) {
            RecordLineDraw(d, list, d->line_runs[i].start, d->line_runs[i].count,
                           d->line_runs[i].slot, 0, d->cam_gpu, 0u, 0u, &cache);
        }
        ID3D12GraphicsCommandList_IASetPrimitiveTopology(list, D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
        return;
    }
    memcpy(&k[0], &d->viewport_size[0], sizeof(float));
    memcpy(&k[1], &d->viewport_size[1], sizeof(float));
    memcpy(&k[4], &d->cam_gpu[0], 6u * sizeof(float));
    ID3D12GraphicsCommandList_SetGraphicsRootSignature(list, d->line_root);
    ID3D12GraphicsCommandList_RSSetViewports(list, 1, &d->viewport);
    ID3D12GraphicsCommandList_RSSetScissorRects(list, 1, &d->scissor);
    ID3D12GraphicsCommandList_IASetPrimitiveTopology(list, D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
    ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 10, k, 0);
    ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
        list, 1, ID3D12Resource_GetGPUVirtualAddress(d->line_vertex_buffer));
    ID3D12GraphicsCommandList_SetPipelineState(list,
        d->lighting_enabled ? d->line_pipeline_mrt : d->line_pipeline);
    for (UINT32 i = 0u; i < d->line_run_count; ++i) {
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstant(
            list, 0, d->line_runs[i].start, 2u);
        ID3D12GraphicsCommandList_DrawInstanced(
            list, d->line_runs[i].count, 1u, 0u, 0u);
    }
    ID3D12GraphicsCommandList_IASetPrimitiveTopology(list, D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
}

/* ========================================================================= */
/* Rendering delle sprite (PNG/JPG premoltiplicati, bindless + fallback T1)  */
/* ========================================================================= */
static const char HLSL_SPRITE_FAST_TIER3[] =
HLSL_MATERIAL_FIELDS
"struct A { float4 p : POSITION; float4 c : COLOR; uint tf : TEXCOORD0; float2 uv0 : TEXCOORD1; float2 uv1 : TEXCOORD2; float rotation : TEXCOORD3; uint normal_tex : TEXCOORD4; };\n"
"Texture2D<float4> Tex[] : register(t2);\n"
"SamplerState SmLinear : register(s0);\n"
"SamplerState SmPoint  : register(s1);\n"
"SamplerState SmLinearWrap : register(s2);\n"
"SamplerState SmPointWrap  : register(s3);\n"
"cbuffer S : register(b0) { float2 s; float2 camT; float4 camXY; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float2 uv : TEXCOORD0; float4 c : COLOR; nointerpolation uint tex : TEXCOORD1; nointerpolation uint nearest : TEXCOORD2; nointerpolation uint normal_tex : TEXCOORD3; nointerpolation float rotation : TEXCOORD4; nointerpolation uint flips : TEXCOORD5; float2 local : TEXCOORD6; nointerpolation float2 size : TEXCOORD8; nointerpolation float4 uv_clamp : TEXCOORD9; };\n"
"V VSSpriteFast(A q, uint v : SV_VertexID)\n"
"{\n"
"    V o; MATERIAL_SET(o, (q.tf >> 27u) & 1u) o.normal_tex = q.normal_tex; o.rotation = q.rotation; o.flips = (q.tf >> 24u) & 3u;\n"
"    if ((q.tf & 0x80000000u) || q.p.z <= 0.0 || q.p.w <= 0.0) { o.p = float4(0, 0, 2, 1); o.uv = 0; o.c = 0; o.tex = 0; o.nearest = 0; o.local = 0; o.size = 0; o.uv_clamp = 0; return o; }\n"
"    float2 u = float2(v & 1u, v >> 1u);\n"
"    float cam_scale = (((q.tf >> 28u) & 1u) == 0u) ? max(length(camXY.xy), 1e-4) : 1.0;\n"
"    float pad = 1.0 / cam_scale;\n"
"    float2 half_sz = 0.5 * q.p.zw;\n"
"    float2 local = (u * 2.0 - 1.0) * (half_sz + pad);\n"
"    float2 lp = local + half_sz;\n"
"    float sn = sin(q.rotation), cs = cos(q.rotation);\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 wp = q.p.xy + half_sz + rotated;\n"
"    if (((q.tf >> 28u) & 1u) == 0u) wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;\n"
"    float2 pos = wp / s * float2(2.0, -2.0) + float2(-1.0, 1.0);\n"
"    float2 t = lp / q.p.zw;\n"
"    if (q.tf & 0x01000000u) t.x = 1.0 - t.x;\n"
"    if (q.tf & 0x02000000u) t.y = 1.0 - t.y;\n"
"    uint wrap = (q.tf >> 29u) & 1u;\n"
"    float2 uv0 = (wrap != 0u) ? (q.uv0 * 64.0 - 32.0) : q.uv0;\n"
"    float2 uv1 = (wrap != 0u) ? (q.uv1 * 64.0 - 32.0) : q.uv1;\n"
"    o.p = float4(pos, 0.0, 1.0);\n"
"    o.uv = lerp(uv0, uv1, t);\n"
"    o.c = q.c;\n"
"    o.tex = q.tf & 0x00FFFFFFu;\n"
"    o.nearest = ((q.tf >> 26u) & 1u) | (wrap << 1u);\n"
"    o.local = lp;\n"
"    o.size = q.p.zw;\n"
"    o.uv_clamp = float4(min(uv0, uv1), max(uv0, uv1));\n"
"    return o;\n"
"}\n"
"float4 PSSpriteColor(V i)\n"
"{\n"
"    float2 px = max(float2(length(float2(ddx(i.local.x), ddy(i.local.x))), length(float2(ddx(i.local.y), ddy(i.local.y)))), float2(1e-4, 1e-4));\n"
"    float2 lo = max(i.local - 0.5 * px, 0.0);\n"
"    float2 hi = min(i.local + 0.5 * px, i.size);\n"
"    float2 cov2 = max(hi - lo, 0.0) / px;\n"
"    float cov = cov2.x * cov2.y;\n"
"    if (cov <= 0.0) discard;\n"
"    uint is_nearest = i.nearest & 1u; uint is_wrap = (i.nearest >> 1u) & 1u;\n"
"    float2 suv = (is_wrap != 0u) ? i.uv : clamp(i.uv, i.uv_clamp.xy, i.uv_clamp.zw);\n"
"    uint idx = NonUniformResourceIndex(i.tex);\n"
"    float4 tx = (is_wrap != 0u) ? ((is_nearest != 0u) ? Tex[idx].SampleLevel(SmPointWrap, suv, 0.0) : Tex[idx].Sample(SmLinearWrap, suv)) : ((is_nearest != 0u) ? Tex[idx].SampleLevel(SmPoint, suv, 0.0) : Tex[idx].Sample(SmLinear, suv));\n"
"    float4 col = float4(tx.rgb * i.c.rgb * i.c.a, tx.a * i.c.a) * cov;\n"
"    if (col.a <= 0.0) discard;\n"
"    return col;\n"
"}\n"
"float3 SpriteSurfaceNormal(V i) { if (i.normal_tex == 0xFFFFFFFFu) return float3(0,0,1); float2 suv = clamp(i.uv, i.uv_clamp.xy, i.uv_clamp.zw); float3 n = Tex[NonUniformResourceIndex(i.normal_tex)].Sample(SmLinear, suv).xyz * 2.0 - 1.0; SPRITE_NORMAL_WORLD(i,n) }\n"
"#undef MATERIAL_NORMAL\n#define MATERIAL_NORMAL(i) SpriteSurfaceNormal(i)\n"
HLSL_MATERIAL_PIXEL("PSSprite");

static const char HLSL_SPRITE_SPARSE_TIER3[] =
HLSL_MATERIAL_FIELDS
"struct S { float4 p; uint c; uint tf; uint uv0; uint uv1; float rotation; uint normal_tex; };\n"
"StructuredBuffer<S> I : register(t0);\n"
"StructuredBuffer<uint> O : register(t1);\n"
"Texture2D<float4> Tex[] : register(t2);\n"
"SamplerState SmLinear : register(s0);\n"
"SamplerState SmPoint  : register(s1);\n"
"SamplerState SmLinearWrap : register(s2);\n"
"SamplerState SmPointWrap  : register(s3);\n"
"cbuffer C : register(b0) { float2 s; uint base_inst; uint pad; float4 camXY; float2 camT; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float2 uv : TEXCOORD0; float4 c : COLOR; nointerpolation uint tex : TEXCOORD1; nointerpolation uint nearest : TEXCOORD2; nointerpolation uint normal_tex : TEXCOORD3; nointerpolation float rotation : TEXCOORD4; nointerpolation uint flips : TEXCOORD5; float2 local : TEXCOORD6; nointerpolation float2 size : TEXCOORD8; nointerpolation float4 uv_clamp : TEXCOORD9; };\n"
"V VSSprite(uint v : SV_VertexID, uint i : SV_InstanceID)\n"
"{\n"
"    S q = I[O[base_inst + i]]; V o; MATERIAL_SET(o, (q.tf >> 27u) & 1u) o.normal_tex = q.normal_tex; o.rotation = q.rotation; o.flips = (q.tf >> 24u) & 3u;\n"
"    if ((q.tf & 0x80000000u) || q.p.z <= 0.0 || q.p.w <= 0.0) { o.p = float4(0, 0, 2, 1); o.uv = 0; o.c = 0; o.tex = 0; o.nearest = 0; o.local = 0; o.size = 0; o.uv_clamp = 0; return o; }\n"
"    float2 u = float2(v & 1u, v >> 1u);\n"
"    float cam_scale = (((q.tf >> 28u) & 1u) == 0u) ? max(length(camXY.xy), 1e-4) : 1.0;\n"
"    float pad = 1.0 / cam_scale;\n"
"    float2 half_sz = 0.5 * q.p.zw;\n"
"    float2 local = (u * 2.0 - 1.0) * (half_sz + pad);\n"
"    float2 lp = local + half_sz;\n"
"    float sn = sin(q.rotation), cs = cos(q.rotation);\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 wp = q.p.xy + half_sz + rotated;\n"
"    if (((q.tf >> 28u) & 1u) == 0u) wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;\n"
"    float2 pos = wp / s * float2(2.0, -2.0) + float2(-1.0, 1.0);\n"
"    float2 t = lp / q.p.zw;\n"
"    if (q.tf & 0x01000000u) t.x = 1.0 - t.x;\n"
"    if (q.tf & 0x02000000u) t.y = 1.0 - t.y;\n"
"    float2 uv0 = float2(q.uv0 & 0xFFFFu, q.uv0 >> 16u) * (1.0 / 65535.0);\n"
"    float2 uv1 = float2(q.uv1 & 0xFFFFu, q.uv1 >> 16u) * (1.0 / 65535.0);\n"
"    uint wrap = (q.tf >> 29u) & 1u;\n"
"    if (wrap != 0u) { uv0 = uv0 * 64.0 - 32.0; uv1 = uv1 * 64.0 - 32.0; }\n"
"    uint c = q.c;\n"
"    o.p = float4(pos, 0.0, 1.0);\n"
"    o.uv = lerp(uv0, uv1, t);\n"
"    o.c = float4(c & 255u, (c >> 8u) & 255u, (c >> 16u) & 255u, c >> 24u) * (1.0 / 255.0);\n"
"    o.tex = q.tf & 0x00FFFFFFu;\n"
"    o.nearest = ((q.tf >> 26u) & 1u) | (wrap << 1u);\n"
"    o.local = lp;\n"
"    o.size = q.p.zw;\n"
"    o.uv_clamp = float4(min(uv0, uv1), max(uv0, uv1));\n"
"    return o;\n"
"}\n"
"float4 PSSpriteColor(V i)\n"
"{\n"
"    float2 px = max(float2(length(float2(ddx(i.local.x), ddy(i.local.x))), length(float2(ddx(i.local.y), ddy(i.local.y)))), float2(1e-4, 1e-4));\n"
"    float2 lo = max(i.local - 0.5 * px, 0.0);\n"
"    float2 hi = min(i.local + 0.5 * px, i.size);\n"
"    float2 cov2 = max(hi - lo, 0.0) / px;\n"
"    float cov = cov2.x * cov2.y;\n"
"    if (cov <= 0.0) discard;\n"
"    uint is_nearest = i.nearest & 1u; uint is_wrap = (i.nearest >> 1u) & 1u;\n"
"    float2 suv = (is_wrap != 0u) ? i.uv : clamp(i.uv, i.uv_clamp.xy, i.uv_clamp.zw);\n"
"    uint idx = NonUniformResourceIndex(i.tex);\n"
"    float4 tx = (is_wrap != 0u) ? ((is_nearest != 0u) ? Tex[idx].SampleLevel(SmPointWrap, suv, 0.0) : Tex[idx].Sample(SmLinearWrap, suv)) : ((is_nearest != 0u) ? Tex[idx].SampleLevel(SmPoint, suv, 0.0) : Tex[idx].Sample(SmLinear, suv));\n"
"    float4 col = float4(tx.rgb * i.c.rgb * i.c.a, tx.a * i.c.a) * cov;\n"
"    if (col.a <= 0.0) discard;\n"
"    return col;\n"
"}\n"
"float3 SpriteSurfaceNormal(V i) { if (i.normal_tex == 0xFFFFFFFFu) return float3(0,0,1); float2 suv = clamp(i.uv, i.uv_clamp.xy, i.uv_clamp.zw); float3 n = Tex[NonUniformResourceIndex(i.normal_tex)].Sample(SmLinear, suv).xyz * 2.0 - 1.0; SPRITE_NORMAL_WORLD(i,n) }\n"
"#undef MATERIAL_NORMAL\n#define MATERIAL_NORMAL(i) SpriteSurfaceNormal(i)\n"
HLSL_MATERIAL_PIXEL("PSSprite");

static const char HLSL_SPRITE_FAST_TIER2[] =
HLSL_MATERIAL_FIELDS
"struct A { float4 p : POSITION; float4 c : COLOR; uint tf : TEXCOORD0; float2 uv0 : TEXCOORD1; float2 uv1 : TEXCOORD2; float rotation : TEXCOORD3; uint normal_tex : TEXCOORD4; };\n"
"Texture2D<float4> Tex[4096] : register(t2);\n"
"SamplerState SmLinear : register(s0);\n"
"SamplerState SmPoint  : register(s1);\n"
"SamplerState SmLinearWrap : register(s2);\n"
"SamplerState SmPointWrap  : register(s3);\n"
"cbuffer S : register(b0) { float2 s; float2 camT; float4 camXY; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float2 uv : TEXCOORD0; float4 c : COLOR; nointerpolation uint tex : TEXCOORD1; nointerpolation uint nearest : TEXCOORD2; nointerpolation uint normal_tex : TEXCOORD3; nointerpolation float rotation : TEXCOORD4; nointerpolation uint flips : TEXCOORD5; float2 local : TEXCOORD6; nointerpolation float2 size : TEXCOORD8; nointerpolation float4 uv_clamp : TEXCOORD9; };\n"
"V VSSpriteFast(A q, uint v : SV_VertexID)\n"
"{\n"
"    V o; MATERIAL_SET(o, (q.tf >> 27u) & 1u) o.normal_tex = q.normal_tex; o.rotation = q.rotation; o.flips = (q.tf >> 24u) & 3u;\n"
"    if ((q.tf & 0x80000000u) || q.p.z <= 0.0 || q.p.w <= 0.0) { o.p = float4(0, 0, 2, 1); o.uv = 0; o.c = 0; o.tex = 0; o.nearest = 0; o.local = 0; o.size = 0; o.uv_clamp = 0; return o; }\n"
"    float2 u = float2(v & 1u, v >> 1u);\n"
"    float cam_scale = (((q.tf >> 28u) & 1u) == 0u) ? max(length(camXY.xy), 1e-4) : 1.0;\n"
"    float pad = 1.0 / cam_scale;\n"
"    float2 half_sz = 0.5 * q.p.zw;\n"
"    float2 local = (u * 2.0 - 1.0) * (half_sz + pad);\n"
"    float2 lp = local + half_sz;\n"
"    float sn = sin(q.rotation), cs = cos(q.rotation);\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 wp = q.p.xy + half_sz + rotated;\n"
"    if (((q.tf >> 28u) & 1u) == 0u) wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;\n"
"    float2 pos = wp / s * float2(2.0, -2.0) + float2(-1.0, 1.0);\n"
"    float2 t = lp / q.p.zw;\n"
"    if (q.tf & 0x01000000u) t.x = 1.0 - t.x;\n"
"    if (q.tf & 0x02000000u) t.y = 1.0 - t.y;\n"
"    uint wrap = (q.tf >> 29u) & 1u;\n"
"    float2 uv0 = (wrap != 0u) ? (q.uv0 * 64.0 - 32.0) : q.uv0;\n"
"    float2 uv1 = (wrap != 0u) ? (q.uv1 * 64.0 - 32.0) : q.uv1;\n"
"    o.p = float4(pos, 0.0, 1.0);\n"
"    o.uv = lerp(uv0, uv1, t);\n"
"    o.c = q.c;\n"
"    o.tex = q.tf & 0x00FFFFFFu;\n"
"    o.nearest = ((q.tf >> 26u) & 1u) | (wrap << 1u);\n"
"    o.local = lp;\n"
"    o.size = q.p.zw;\n"
"    o.uv_clamp = float4(min(uv0, uv1), max(uv0, uv1));\n"
"    return o;\n"
"}\n"
"float4 PSSpriteColor(V i)\n"
"{\n"
"    float2 px = max(float2(length(float2(ddx(i.local.x), ddy(i.local.x))), length(float2(ddx(i.local.y), ddy(i.local.y)))), float2(1e-4, 1e-4));\n"
"    float2 lo = max(i.local - 0.5 * px, 0.0);\n"
"    float2 hi = min(i.local + 0.5 * px, i.size);\n"
"    float2 cov2 = max(hi - lo, 0.0) / px;\n"
"    float cov = cov2.x * cov2.y;\n"
"    if (cov <= 0.0) discard;\n"
"    uint is_nearest = i.nearest & 1u; uint is_wrap = (i.nearest >> 1u) & 1u;\n"
"    float2 suv = (is_wrap != 0u) ? i.uv : clamp(i.uv, i.uv_clamp.xy, i.uv_clamp.zw);\n"
"    uint idx = NonUniformResourceIndex(i.tex);\n"
"    float4 tx = (is_wrap != 0u) ? ((is_nearest != 0u) ? Tex[idx].SampleLevel(SmPointWrap, suv, 0.0) : Tex[idx].Sample(SmLinearWrap, suv)) : ((is_nearest != 0u) ? Tex[idx].SampleLevel(SmPoint, suv, 0.0) : Tex[idx].Sample(SmLinear, suv));\n"
"    float4 col = float4(tx.rgb * i.c.rgb * i.c.a, tx.a * i.c.a) * cov;\n"
"    if (col.a <= 0.0) discard;\n"
"    return col;\n"
"}\n"
"float3 SpriteSurfaceNormal(V i) { if (i.normal_tex == 0xFFFFFFFFu) return float3(0,0,1); float2 suv = clamp(i.uv, i.uv_clamp.xy, i.uv_clamp.zw); float3 n = Tex[NonUniformResourceIndex(i.normal_tex)].Sample(SmLinear, suv).xyz * 2.0 - 1.0; SPRITE_NORMAL_WORLD(i,n) }\n"
"#undef MATERIAL_NORMAL\n#define MATERIAL_NORMAL(i) SpriteSurfaceNormal(i)\n"
HLSL_MATERIAL_PIXEL("PSSprite");

static const char HLSL_SPRITE_SPARSE_TIER2[] =
HLSL_MATERIAL_FIELDS
"struct S { float4 p; uint c; uint tf; uint uv0; uint uv1; float rotation; uint normal_tex; };\n"
"StructuredBuffer<S> I : register(t0);\n"
"StructuredBuffer<uint> O : register(t1);\n"
"Texture2D<float4> Tex[4096] : register(t2);\n"
"SamplerState SmLinear : register(s0);\n"
"SamplerState SmPoint  : register(s1);\n"
"SamplerState SmLinearWrap : register(s2);\n"
"SamplerState SmPointWrap  : register(s3);\n"
"cbuffer C : register(b0) { float2 s; uint base_inst; uint pad; float4 camXY; float2 camT; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float2 uv : TEXCOORD0; float4 c : COLOR; nointerpolation uint tex : TEXCOORD1; nointerpolation uint nearest : TEXCOORD2; nointerpolation uint normal_tex : TEXCOORD3; nointerpolation float rotation : TEXCOORD4; nointerpolation uint flips : TEXCOORD5; float2 local : TEXCOORD6; nointerpolation float2 size : TEXCOORD8; nointerpolation float4 uv_clamp : TEXCOORD9; };\n"
"V VSSprite(uint v : SV_VertexID, uint i : SV_InstanceID)\n"
"{\n"
"    S q = I[O[base_inst + i]]; V o; MATERIAL_SET(o, (q.tf >> 27u) & 1u) o.normal_tex = q.normal_tex; o.rotation = q.rotation; o.flips = (q.tf >> 24u) & 3u;\n"
"    if ((q.tf & 0x80000000u) || q.p.z <= 0.0 || q.p.w <= 0.0) { o.p = float4(0, 0, 2, 1); o.uv = 0; o.c = 0; o.tex = 0; o.nearest = 0; o.local = 0; o.size = 0; o.uv_clamp = 0; return o; }\n"
"    float2 u = float2(v & 1u, v >> 1u);\n"
"    float cam_scale = (((q.tf >> 28u) & 1u) == 0u) ? max(length(camXY.xy), 1e-4) : 1.0;\n"
"    float pad = 1.0 / cam_scale;\n"
"    float2 half_sz = 0.5 * q.p.zw;\n"
"    float2 local = (u * 2.0 - 1.0) * (half_sz + pad);\n"
"    float2 lp = local + half_sz;\n"
"    float sn = sin(q.rotation), cs = cos(q.rotation);\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 wp = q.p.xy + half_sz + rotated;\n"
"    if (((q.tf >> 28u) & 1u) == 0u) wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;\n"
"    float2 pos = wp / s * float2(2.0, -2.0) + float2(-1.0, 1.0);\n"
"    float2 t = lp / q.p.zw;\n"
"    if (q.tf & 0x01000000u) t.x = 1.0 - t.x;\n"
"    if (q.tf & 0x02000000u) t.y = 1.0 - t.y;\n"
"    float2 uv0 = float2(q.uv0 & 0xFFFFu, q.uv0 >> 16u) * (1.0 / 65535.0);\n"
"    float2 uv1 = float2(q.uv1 & 0xFFFFu, q.uv1 >> 16u) * (1.0 / 65535.0);\n"
"    uint wrap = (q.tf >> 29u) & 1u;\n"
"    if (wrap != 0u) { uv0 = uv0 * 64.0 - 32.0; uv1 = uv1 * 64.0 - 32.0; }\n"
"    uint c = q.c;\n"
"    o.p = float4(pos, 0.0, 1.0);\n"
"    o.uv = lerp(uv0, uv1, t);\n"
"    o.c = float4(c & 255u, (c >> 8u) & 255u, (c >> 16u) & 255u, c >> 24u) * (1.0 / 255.0);\n"
"    o.tex = q.tf & 0x00FFFFFFu;\n"
"    o.nearest = ((q.tf >> 26u) & 1u) | (wrap << 1u);\n"
"    o.local = lp;\n"
"    o.size = q.p.zw;\n"
"    o.uv_clamp = float4(min(uv0, uv1), max(uv0, uv1));\n"
"    return o;\n"
"}\n"
"float4 PSSpriteColor(V i)\n"
"{\n"
"    float2 px = max(float2(length(float2(ddx(i.local.x), ddy(i.local.x))), length(float2(ddx(i.local.y), ddy(i.local.y)))), float2(1e-4, 1e-4));\n"
"    float2 lo = max(i.local - 0.5 * px, 0.0);\n"
"    float2 hi = min(i.local + 0.5 * px, i.size);\n"
"    float2 cov2 = max(hi - lo, 0.0) / px;\n"
"    float cov = cov2.x * cov2.y;\n"
"    if (cov <= 0.0) discard;\n"
"    uint is_nearest = i.nearest & 1u; uint is_wrap = (i.nearest >> 1u) & 1u;\n"
"    float2 suv = (is_wrap != 0u) ? i.uv : clamp(i.uv, i.uv_clamp.xy, i.uv_clamp.zw);\n"
"    uint idx = NonUniformResourceIndex(i.tex);\n"
"    float4 tx = (is_wrap != 0u) ? ((is_nearest != 0u) ? Tex[idx].SampleLevel(SmPointWrap, suv, 0.0) : Tex[idx].Sample(SmLinearWrap, suv)) : ((is_nearest != 0u) ? Tex[idx].SampleLevel(SmPoint, suv, 0.0) : Tex[idx].Sample(SmLinear, suv));\n"
"    float4 col = float4(tx.rgb * i.c.rgb * i.c.a, tx.a * i.c.a) * cov;\n"
"    if (col.a <= 0.0) discard;\n"
"    return col;\n"
"}\n"
"float3 SpriteSurfaceNormal(V i) { if (i.normal_tex == 0xFFFFFFFFu) return float3(0,0,1); float2 suv = clamp(i.uv, i.uv_clamp.xy, i.uv_clamp.zw); float3 n = Tex[NonUniformResourceIndex(i.normal_tex)].Sample(SmLinear, suv).xyz * 2.0 - 1.0; SPRITE_NORMAL_WORLD(i,n) }\n"
"#undef MATERIAL_NORMAL\n#define MATERIAL_NORMAL(i) SpriteSurfaceNormal(i)\n"
HLSL_MATERIAL_PIXEL("PSSprite");

static const char HLSL_SPRITE_FAST_TIER1[] =
HLSL_MATERIAL_FIELDS
"struct A { float4 p : POSITION; float4 c : COLOR; uint tf : TEXCOORD0; float2 uv0 : TEXCOORD1; float2 uv1 : TEXCOORD2; float rotation : TEXCOORD3; uint normal_tex : TEXCOORD4; };\n"
"Texture2D<float4> Tex : register(t2);\n"
"Texture2D<float4> Nrm : register(t3);\n"
"SamplerState SmLinear : register(s0);\n"
"SamplerState SmPoint  : register(s1);\n"
"SamplerState SmLinearWrap : register(s2);\n"
"SamplerState SmPointWrap  : register(s3);\n"
"cbuffer S : register(b0) { float2 s; float2 camT; float4 camXY; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float2 uv : TEXCOORD0; float4 c : COLOR; nointerpolation uint nearest : TEXCOORD1; nointerpolation uint normal_tex : TEXCOORD2; nointerpolation float rotation : TEXCOORD3; nointerpolation uint flips : TEXCOORD4; float2 local : TEXCOORD6; nointerpolation float2 size : TEXCOORD8; nointerpolation float4 uv_clamp : TEXCOORD9; };\n"
"V VSSpriteFast(A q, uint v : SV_VertexID)\n"
"{\n"
"    V o; MATERIAL_SET(o, (q.tf >> 27u) & 1u) o.normal_tex = q.normal_tex; o.rotation = q.rotation; o.flips = (q.tf >> 24u) & 3u;\n"
"    if ((q.tf & 0x80000000u) || q.p.z <= 0.0 || q.p.w <= 0.0) { o.p = float4(0, 0, 2, 1); o.uv = 0; o.c = 0; o.nearest = 0; o.local = 0; o.size = 0; o.uv_clamp = 0; return o; }\n"
"    float2 u = float2(v & 1u, v >> 1u);\n"
"    float cam_scale = (((q.tf >> 28u) & 1u) == 0u) ? max(length(camXY.xy), 1e-4) : 1.0;\n"
"    float pad = 1.0 / cam_scale;\n"
"    float2 half_sz = 0.5 * q.p.zw;\n"
"    float2 local = (u * 2.0 - 1.0) * (half_sz + pad);\n"
"    float2 lp = local + half_sz;\n"
"    float sn = sin(q.rotation), cs = cos(q.rotation);\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 wp = q.p.xy + half_sz + rotated;\n"
"    if (((q.tf >> 28u) & 1u) == 0u) wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;\n"
"    float2 pos = wp / s * float2(2.0, -2.0) + float2(-1.0, 1.0);\n"
"    float2 t = lp / q.p.zw;\n"
"    if (q.tf & 0x01000000u) t.x = 1.0 - t.x;\n"
"    if (q.tf & 0x02000000u) t.y = 1.0 - t.y;\n"
"    uint wrap = (q.tf >> 29u) & 1u;\n"
"    float2 uv0 = (wrap != 0u) ? (q.uv0 * 64.0 - 32.0) : q.uv0;\n"
"    float2 uv1 = (wrap != 0u) ? (q.uv1 * 64.0 - 32.0) : q.uv1;\n"
"    o.p = float4(pos, 0.0, 1.0);\n"
"    o.uv = lerp(uv0, uv1, t);\n"
"    o.c = q.c;\n"
"    o.nearest = ((q.tf >> 26u) & 1u) | (wrap << 1u);\n"
"    o.local = lp;\n"
"    o.size = q.p.zw;\n"
"    o.uv_clamp = float4(min(uv0, uv1), max(uv0, uv1));\n"
"    return o;\n"
"}\n"
"float4 PSSpriteColor(V i)\n"
"{\n"
"    float2 px = max(float2(length(float2(ddx(i.local.x), ddy(i.local.x))), length(float2(ddx(i.local.y), ddy(i.local.y)))), float2(1e-4, 1e-4));\n"
"    float2 lo = max(i.local - 0.5 * px, 0.0);\n"
"    float2 hi = min(i.local + 0.5 * px, i.size);\n"
"    float2 cov2 = max(hi - lo, 0.0) / px;\n"
"    float cov = cov2.x * cov2.y;\n"
"    if (cov <= 0.0) discard;\n"
"    uint is_nearest = i.nearest & 1u; uint is_wrap = (i.nearest >> 1u) & 1u;\n"
"    float2 suv = (is_wrap != 0u) ? i.uv : clamp(i.uv, i.uv_clamp.xy, i.uv_clamp.zw);\n"
"    float4 tx = (is_wrap != 0u) ? ((is_nearest != 0u) ? Tex.SampleLevel(SmPointWrap, suv, 0.0) : Tex.Sample(SmLinearWrap, suv)) : ((is_nearest != 0u) ? Tex.SampleLevel(SmPoint, suv, 0.0) : Tex.Sample(SmLinear, suv));\n"
"    float4 col = float4(tx.rgb * i.c.rgb * i.c.a, tx.a * i.c.a) * cov;\n"
"    if (col.a <= 0.0) discard;\n"
"    return col;\n"
"}\n"
"float3 SpriteSurfaceNormal(V i) { if (i.normal_tex == 0xFFFFFFFFu) return float3(0,0,1); float2 suv = clamp(i.uv, i.uv_clamp.xy, i.uv_clamp.zw); float3 n = Nrm.Sample(SmLinear, suv).xyz * 2.0 - 1.0; SPRITE_NORMAL_WORLD(i,n) }\n"
"#undef MATERIAL_NORMAL\n#define MATERIAL_NORMAL(i) SpriteSurfaceNormal(i)\n"
HLSL_MATERIAL_PIXEL("PSSprite");

static const char HLSL_SPRITE_SPARSE_TIER1[] =
HLSL_MATERIAL_FIELDS
"struct S { float4 p; uint c; uint tf; uint uv0; uint uv1; float rotation; uint normal_tex; };\n"
"StructuredBuffer<S> I : register(t0);\n"
"StructuredBuffer<uint> O : register(t1);\n"
"Texture2D<float4> Tex : register(t2);\n"
"Texture2D<float4> Nrm : register(t3);\n"
"SamplerState SmLinear : register(s0);\n"
"SamplerState SmPoint  : register(s1);\n"
"SamplerState SmLinearWrap : register(s2);\n"
"SamplerState SmPointWrap  : register(s3);\n"
"cbuffer C : register(b0) { float2 s; uint base_inst; uint pad; float4 camXY; float2 camT; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float2 uv : TEXCOORD0; float4 c : COLOR; nointerpolation uint nearest : TEXCOORD1; nointerpolation uint normal_tex : TEXCOORD2; nointerpolation float rotation : TEXCOORD3; nointerpolation uint flips : TEXCOORD4; float2 local : TEXCOORD6; nointerpolation float2 size : TEXCOORD8; nointerpolation float4 uv_clamp : TEXCOORD9; };\n"
"V VSSprite(uint v : SV_VertexID, uint i : SV_InstanceID)\n"
"{\n"
"    S q = I[O[base_inst + i]]; V o; MATERIAL_SET(o, (q.tf >> 27u) & 1u) o.normal_tex = q.normal_tex; o.rotation = q.rotation; o.flips = (q.tf >> 24u) & 3u;\n"
"    if ((q.tf & 0x80000000u) || q.p.z <= 0.0 || q.p.w <= 0.0) { o.p = float4(0, 0, 2, 1); o.uv = 0; o.c = 0; o.nearest = 0; o.local = 0; o.size = 0; o.uv_clamp = 0; return o; }\n"
"    float2 u = float2(v & 1u, v >> 1u);\n"
"    float cam_scale = (((q.tf >> 28u) & 1u) == 0u) ? max(length(camXY.xy), 1e-4) : 1.0;\n"
"    float pad = 1.0 / cam_scale;\n"
"    float2 half_sz = 0.5 * q.p.zw;\n"
"    float2 local = (u * 2.0 - 1.0) * (half_sz + pad);\n"
"    float2 lp = local + half_sz;\n"
"    float sn = sin(q.rotation), cs = cos(q.rotation);\n"
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n"
"    float2 wp = q.p.xy + half_sz + rotated;\n"
"    if (((q.tf >> 28u) & 1u) == 0u) wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;\n"
"    float2 pos = wp / s * float2(2.0, -2.0) + float2(-1.0, 1.0);\n"
"    float2 t = lp / q.p.zw;\n"
"    if (q.tf & 0x01000000u) t.x = 1.0 - t.x;\n"
"    if (q.tf & 0x02000000u) t.y = 1.0 - t.y;\n"
"    float2 uv0 = float2(q.uv0 & 0xFFFFu, q.uv0 >> 16u) * (1.0 / 65535.0);\n"
"    float2 uv1 = float2(q.uv1 & 0xFFFFu, q.uv1 >> 16u) * (1.0 / 65535.0);\n"
"    uint wrap = (q.tf >> 29u) & 1u;\n"
"    if (wrap != 0u) { uv0 = uv0 * 64.0 - 32.0; uv1 = uv1 * 64.0 - 32.0; }\n"
"    uint c = q.c;\n"
"    o.p = float4(pos, 0.0, 1.0);\n"
"    o.uv = lerp(uv0, uv1, t);\n"
"    o.c = float4(c & 255u, (c >> 8u) & 255u, (c >> 16u) & 255u, c >> 24u) * (1.0 / 255.0);\n"
"    o.nearest = ((q.tf >> 26u) & 1u) | (wrap << 1u);\n"
"    o.local = lp;\n"
"    o.size = q.p.zw;\n"
"    o.uv_clamp = float4(min(uv0, uv1), max(uv0, uv1));\n"
"    return o;\n"
"}\n"
"float4 PSSpriteColor(V i)\n"
"{\n"
"    float2 px = max(float2(length(float2(ddx(i.local.x), ddy(i.local.x))), length(float2(ddx(i.local.y), ddy(i.local.y)))), float2(1e-4, 1e-4));\n"
"    float2 lo = max(i.local - 0.5 * px, 0.0);\n"
"    float2 hi = min(i.local + 0.5 * px, i.size);\n"
"    float2 cov2 = max(hi - lo, 0.0) / px;\n"
"    float cov = cov2.x * cov2.y;\n"
"    if (cov <= 0.0) discard;\n"
"    uint is_nearest = i.nearest & 1u; uint is_wrap = (i.nearest >> 1u) & 1u;\n"
"    float2 suv = (is_wrap != 0u) ? i.uv : clamp(i.uv, i.uv_clamp.xy, i.uv_clamp.zw);\n"
"    float4 tx = (is_wrap != 0u) ? ((is_nearest != 0u) ? Tex.SampleLevel(SmPointWrap, suv, 0.0) : Tex.Sample(SmLinearWrap, suv)) : ((is_nearest != 0u) ? Tex.SampleLevel(SmPoint, suv, 0.0) : Tex.Sample(SmLinear, suv));\n"
"    float4 col = float4(tx.rgb * i.c.rgb * i.c.a, tx.a * i.c.a) * cov;\n"
"    if (col.a <= 0.0) discard;\n"
"    return col;\n"
"}\n"
"float3 SpriteSurfaceNormal(V i) { if (i.normal_tex == 0xFFFFFFFFu) return float3(0,0,1); float2 suv = clamp(i.uv, i.uv_clamp.xy, i.uv_clamp.zw); float3 n = Nrm.Sample(SmLinear, suv).xyz * 2.0 - 1.0; SPRITE_NORMAL_WORLD(i,n) }\n"
"#undef MATERIAL_NORMAL\n#define MATERIAL_NORMAL(i) SpriteSurfaceNormal(i)\n"
HLSL_MATERIAL_PIXEL("PSSprite");

#define HLSL_SPRITE_EXTRUDE_SHARED(TEX_DECL, TEX_SAMPLE, NORMAL_SAMPLE, EX_FIELDS, EX_SET) \
HLSL_MATERIAL_FIELDS \
"struct S { float4 p; uint c; uint tf; uint uv0; uint uv1; float rotation; uint normal_tex; };\n" \
"struct E { float height; float lean_x; float shade_front; float shade_side; float bevel; float pad; };\n" \
"StructuredBuffer<S> I : register(t0);\n" \
"StructuredBuffer<uint> O : register(t1);\n" \
"StructuredBuffer<E> Extrudes : register(t2);\n" \
TEX_DECL \
"SamplerState SmLinear : register(s0);\n" \
"SamplerState SmPoint  : register(s1);\n" \
"cbuffer C : register(b0) { float2 s; uint base_inst; uint pad; float4 camXY; float2 camT; };\n" \
"struct V { MATERIAL_FIELD float4 p : SV_Position; float2 uv : TEXCOORD0; float4 c : COLOR; nointerpolation float3 ex : TEXCOORD1; float2 qlocal : TEXCOORD2; nointerpolation uint normal_tex : TEXCOORD6; nointerpolation float rotation : TEXCOORD8; nointerpolation uint flips : TEXCOORD9; " EX_FIELDS " };\n" \
"V VSSpriteExtrude(uint v : SV_VertexID, uint i : SV_InstanceID)\n" \
"{\n" \
"    uint slot = O[base_inst + i]; S q = I[slot]; E ex = Extrudes[slot]; V o; MATERIAL_SET(o, (q.tf >> 27u) & 1u) o.normal_tex = q.normal_tex; o.rotation = q.rotation; o.flips = (q.tf >> 24u) & 3u;\n" \
"    if (q.tf & 0x80000000u) { o.p = float4(2, 2, 2, 1); o.uv = 0; o.c = 0; o.ex = 0; o.qlocal = 0; " EX_SET " return o; }\n" \
"    static const uint qmap[6] = { 0u, 1u, 2u, 2u, 1u, 3u };\n" \
"    uint slice = v / 6u; uint kv = qmap[v % 6u];\n" \
"    uint needed = (ex.height > 0.001) ? min(23u, max(1u, (uint)ceil(max(ex.height, abs(ex.lean_x))))) : 0u;\n" \
"    uint start_slice = 23u - needed;\n" \
"    if (slice < start_slice) { o.p = float4(2, 2, 2, 1); o.uv = 0; o.c = 0; o.ex = 0; o.qlocal = 0; " EX_SET " return o; }\n" \
"    float ft = (needed > 0u) ? (float(slice - start_slice) / float(needed)) : 1.0;\n" \
"    float2 u = float2(kv & 1u, kv >> 1u);\n" \
"    float2 local = (u - 0.5) * q.p.zw;\n" \
"    float sn = sin(q.rotation), cs = cos(q.rotation);\n" \
"    float2 rotated = float2(local.x * cs - local.y * sn, local.x * sn + local.y * cs);\n" \
"    float2 delta = float2(ex.lean_x, -ex.height);\n" \
"    float2 wp = q.p.xy + 0.5 * q.p.zw + rotated + delta * ft;\n" \
"    if (((q.tf >> 28u) & 1u) == 0u) wp = wp.x * camXY.xy + wp.y * camXY.zw + camT;\n" \
"    float2 pos = wp / s * float2(2.0, -2.0) + float2(-1.0, 1.0);\n" \
"    float2 t = u;\n" \
"    if (q.tf & 0x01000000u) t.x = 1.0 - t.x;\n" \
"    if (q.tf & 0x02000000u) t.y = 1.0 - t.y;\n" \
"    float2 uv0 = float2(q.uv0 & 0xFFFFu, q.uv0 >> 16u) * (1.0 / 65535.0);\n" \
"    float2 uv1 = float2(q.uv1 & 0xFFFFu, q.uv1 >> 16u) * (1.0 / 65535.0);\n" \
"    uint c = q.c;\n" \
"    o.p = float4(pos, 0.0, 1.0);\n" \
"    o.uv = lerp(uv0, uv1, t);\n" \
"    o.c = float4(c & 255u, (c >> 8u) & 255u, (c >> 16u) & 255u, c >> 24u) * (1.0 / 255.0);\n" \
"    o.qlocal = u;\n" \
"    float dn = max(length(delta), 1e-4); float sw = abs(delta.x / dn) * 0.7;\n" \
"    float sh = lerp(ex.shade_front, ex.shade_side, sw) * lerp(0.76, 1.0, ft);\n" \
"    o.ex = float3((needed > 0u && slice == 23u) ? ex.bevel : sh, (slice == 23u) ? 1.0 : 0.0, (needed > 0u) ? 1.0 : 0.0);\n" \
"    " EX_SET "\n" \
"    return o;\n" \
"}\n" \
"float4 PSSpriteExtrudeColor(V i)\n" \
"{\n" \
TEX_SAMPLE \
"    float4 col = float4(tx.rgb * i.c.rgb * i.c.a, tx.a * i.c.a);\n" \
"    if (col.a <= 0.0) discard;\n" \
"    if (i.ex.z > 0.5) {\n" \
"        if (i.ex.y < 0.5) {\n" \
"            col.rgb = min(float3(col.a, col.a, col.a), col.rgb * i.ex.x);\n" \
"        } else if (i.ex.x > 0.001) {\n" \
"            float ed = min(min(i.qlocal.x, 1.0 - i.qlocal.x), min(i.qlocal.y, 1.0 - i.qlocal.y));\n" \
"            float qrim = (ed < 0.06) ? (1.0 - ed / 0.06) : 0.0;\n" \
"            float arim = saturate(1.0 - smoothstep(0.30, 0.92, tx.a));\n" \
"            float rim = max(qrim, arim) * saturate(i.ex.x);\n" \
"            col.rgb = min(float3(col.a, col.a, col.a), col.rgb * (1.0 + rim * 0.45) + rim * 0.40 * col.a);\n" \
"        }\n" \
"    }\n" \
"    return col;\n" \
"}\n" \
"float3 SpriteSurfaceNormal(V i) { if (i.normal_tex == 0xFFFFFFFFu) return float3(0,0,1); " NORMAL_SAMPLE " }\n" \
"#undef MATERIAL_NORMAL\n#define MATERIAL_NORMAL(i) SpriteSurfaceNormal(i)\n" \
HLSL_MATERIAL_PIXEL("PSSpriteExtrude");

static const char HLSL_SPRITE_EXTRUDE_TIER3[] =
HLSL_SPRITE_EXTRUDE_SHARED(
    "Texture2D<float4> Tex[] : register(t3);\n",
    "    uint idx = NonUniformResourceIndex(i.tex);\n"
    "    float4 tx = (i.nearest != 0u) ? Tex[idx].SampleLevel(SmPoint, i.uv, 0.0) : Tex[idx].Sample(SmLinear, i.uv);\n",
    "    uint ni = NonUniformResourceIndex(i.normal_tex); float3 n = Tex[ni].Sample(SmLinear, i.uv).xyz * 2.0 - 1.0; SPRITE_NORMAL_WORLD(i,n)",
    "nointerpolation uint tex : TEXCOORD3; nointerpolation uint nearest : TEXCOORD4;",
    "o.tex = q.tf & 0x00FFFFFFu; o.nearest = (q.tf >> 26u) & 1u;")

static const char HLSL_SPRITE_EXTRUDE_TIER2[] =
HLSL_SPRITE_EXTRUDE_SHARED(
    "Texture2D<float4> Tex[4096] : register(t3);\n",
    "    uint idx = NonUniformResourceIndex(i.tex);\n"
    "    float4 tx = (i.nearest != 0u) ? Tex[idx].SampleLevel(SmPoint, i.uv, 0.0) : Tex[idx].Sample(SmLinear, i.uv);\n",
    "    uint ni = NonUniformResourceIndex(i.normal_tex); float3 n = Tex[ni].Sample(SmLinear, i.uv).xyz * 2.0 - 1.0; SPRITE_NORMAL_WORLD(i,n)",
    "nointerpolation uint tex : TEXCOORD3; nointerpolation uint nearest : TEXCOORD4;",
    "o.tex = q.tf & 0x00FFFFFFu; o.nearest = (q.tf >> 26u) & 1u;")

static const char HLSL_SPRITE_EXTRUDE_TIER1[] =
HLSL_SPRITE_EXTRUDE_SHARED(
    "Texture2D<float4> Tex : register(t3);\nTexture2D<float4> Nrm : register(t4);\n",
    "    float4 tx = (i.nearest != 0u) ? Tex.SampleLevel(SmPoint, i.uv, 0.0) : Tex.Sample(SmLinear, i.uv);\n",
    "    float3 n = Nrm.Sample(SmLinear, i.uv).xyz * 2.0 - 1.0; SPRITE_NORMAL_WORLD(i,n)",
    "nointerpolation uint nearest : TEXCOORD3;",
    "o.nearest = (q.tf >> 26u) & 1u;")

static void ReleaseSpritePipelines(DX *d)
{
    ReleaseBlendPsos(d->sprite_fast_pipeline_blend, d->sprite_fast_pipeline_blend_mrt);
    if (d->sprite_fast_pipeline) { ID3D12PipelineState_Release(d->sprite_fast_pipeline); d->sprite_fast_pipeline = NULL; }
    if (d->sprite_fast_pipeline_mrt) { ID3D12PipelineState_Release(d->sprite_fast_pipeline_mrt); d->sprite_fast_pipeline_mrt = NULL; }
    if (d->sprite_fast_root) { ID3D12RootSignature_Release(d->sprite_fast_root); d->sprite_fast_root = NULL; }
    ReleaseBlendPsos(d->sprite_pipeline_blend, d->sprite_pipeline_blend_mrt);
    if (d->sprite_pipeline) { ID3D12PipelineState_Release(d->sprite_pipeline); d->sprite_pipeline = NULL; }
    if (d->sprite_pipeline_mrt) { ID3D12PipelineState_Release(d->sprite_pipeline_mrt); d->sprite_pipeline_mrt = NULL; }
    if (d->sprite_root) { ID3D12RootSignature_Release(d->sprite_root); d->sprite_root = NULL; }
    if (d->sprite_extrude_pipeline) { ID3D12PipelineState_Release(d->sprite_extrude_pipeline); d->sprite_extrude_pipeline = NULL; }
    if (d->sprite_extrude_pipeline_mrt) { ID3D12PipelineState_Release(d->sprite_extrude_pipeline_mrt); d->sprite_extrude_pipeline_mrt = NULL; }
    if (d->sprite_extrude_root) { ID3D12RootSignature_Release(d->sprite_extrude_root); d->sprite_extrude_root = NULL; }
    d->sprite_extrude_active = 0;
    d->sprite_pipelines_ready = 0;
}

static void ReleaseSpriteUploads(DX *d)
{
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        FrameResources *f = &d->frames[i];
        if (f->sprite_upload) {
            if (f->sprite_mapped) ID3D12Resource_Unmap(f->sprite_upload, 0, NULL);
            ID3D12Resource_Release(f->sprite_upload);
            f->sprite_upload = NULL; f->sprite_mapped = NULL;
        }
        if (f->sprite_tex_upload) {
            if (f->sprite_tex_mapped) ID3D12Resource_Unmap(f->sprite_tex_upload, 0, NULL);
            ID3D12Resource_Release(f->sprite_tex_upload);
            f->sprite_tex_upload = NULL; f->sprite_tex_mapped = NULL;
            f->sprite_tex_upload_bytes = 0;
        }
        if (f->sprite_extrude_upload) {
            if (f->sprite_extrude_mapped) ID3D12Resource_Unmap(f->sprite_extrude_upload, 0, NULL);
            ID3D12Resource_Release(f->sprite_extrude_upload);
            f->sprite_extrude_upload = NULL; f->sprite_extrude_mapped = NULL;
            f->sprite_extrude_upload_capacity = 0u;
        }
        if (f->tilemap_upload) {
            if (f->tilemap_mapped) ID3D12Resource_Unmap(f->tilemap_upload, 0, NULL);
            ID3D12Resource_Release(f->tilemap_upload);
            f->tilemap_upload = NULL; f->tilemap_mapped = NULL;
            f->tilemap_upload_capacity = 0u;
        }
    }
    free(d->tilemap_z); d->tilemap_z = NULL;
    free(d->tilemap_blend); d->tilemap_blend = NULL;
    free(d->tilemap_clip); d->tilemap_clip = NULL;
    d->tilemap_draw_count = d->tilemap_scratch_cap = 0u;
}

static void ReleaseSpriteGpu(DX *d)
{
    ReleaseSpriteUploads(d);
    if (d->sprite_extrude_buffer) { ID3D12Resource_Release(d->sprite_extrude_buffer); d->sprite_extrude_buffer = NULL; }
    d->gpu_sprite_extrude_capacity = 0u;
    d->sprite_extrude_state = D3D12_RESOURCE_STATE_COPY_DEST;
    if (d->sprite_buffer) { ID3D12Resource_Release(d->sprite_buffer); d->sprite_buffer = NULL; }
    if (d->sprite_order_buffer) { ID3D12Resource_Release(d->sprite_order_buffer); d->sprite_order_buffer = NULL; }
    if (d->sprite_dummy_tex) { ID3D12Resource_Release(d->sprite_dummy_tex); d->sprite_dummy_tex = NULL; }
    for (UINT32 i = 0; i < d->sprite_gpu_tex_cap; ++i) {
        if (d->sprite_gpu_tex && d->sprite_gpu_tex[i])
            ID3D12Resource_Release(d->sprite_gpu_tex[i]);
    }
    free(d->sprite_gpu_tex); d->sprite_gpu_tex = NULL;
    free(d->sprite_gpu_tex_state); d->sprite_gpu_tex_state = NULL;
    free(d->sprite_gpu_tex_gen); d->sprite_gpu_tex_gen = NULL;
    d->sprite_gpu_tex_cap = 0;
    free(d->sprite_uploaded_ids); d->sprite_uploaded_ids = NULL;
    free(d->sprite_uploaded_gens); d->sprite_uploaded_gens = NULL;
    free(d->sprite_uploaded_old_states); d->sprite_uploaded_old_states = NULL;
    d->sprite_uploaded_count = d->sprite_uploaded_cap = 0u;
    free(d->sprite_runs); d->sprite_runs = NULL;
    free(d->z_draw_items); d->z_draw_items = NULL;
    free(d->z_draw_tmp); d->z_draw_tmp = NULL;
    d->z_draw_capacity = d->z_draw_count = 0u;
    d->sprite_run_count = d->sprite_run_cap = 0;
    if (d->sprite_srv_heap) { ID3D12DescriptorHeap_Release(d->sprite_srv_heap); d->sprite_srv_heap = NULL; }
    d->sprite_srv_capacity = 0;
    ReleaseSpritePipelines(d);
    d->gpu_sprite_capacity = d->gpu_sprite_order_capacity = 0;
    d->sprite_order_gpu_synced = 0;
    d->sprite_default_synced = 0;
    d->sprite_bindless = 0;
}

static void SpritePsoSetup(D3D12_GRAPHICS_PIPELINE_STATE_DESC *pso, ID3D12RootSignature *root);

static HRESULT CreateSpriteExtrudePipeline(DX *d, int tier_mode, int mrt_only)
{
    HRESULT hr = S_OK;
    ID3DBlob *sig = NULL, *err = NULL, *vs = NULL, *ps = NULL;
    D3D12_DESCRIPTOR_RANGE range;
    D3D12_DESCRIPTOR_RANGE normal_range;
    D3D12_STATIC_SAMPLER_DESC samplers[4];
    D3D12_ROOT_PARAMETER params[6];
    D3D12_ROOT_SIGNATURE_DESC rs_desc;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso;
    const UINT num_desc = tier_mode == 2 ? UINT_MAX
                        : (tier_mode == 1 ? SPRITE_TIER2_SLOTS : 1u);
    const char *vs_target = tier_mode > 0 ? "vs_5_1" : "vs_5_0";
    const char *ps_target = tier_mode > 0 ? "ps_5_1" : "ps_5_0";
    const char *src = tier_mode == 2 ? HLSL_SPRITE_EXTRUDE_TIER3
                    : (tier_mode == 1 ? HLSL_SPRITE_EXTRUDE_TIER2 : HLSL_SPRITE_EXTRUDE_TIER1);
    const size_t len = tier_mode == 2 ? sizeof(HLSL_SPRITE_EXTRUDE_TIER3) - 1u
                     : (tier_mode == 1 ? sizeof(HLSL_SPRITE_EXTRUDE_TIER2) - 1u
                                       : sizeof(HLSL_SPRITE_EXTRUDE_TIER1) - 1u);

    if (!mrt_only) {
        if (d->sprite_extrude_pipeline) { ID3D12PipelineState_Release(d->sprite_extrude_pipeline); d->sprite_extrude_pipeline = NULL; }
        if (d->sprite_extrude_pipeline_mrt) { ID3D12PipelineState_Release(d->sprite_extrude_pipeline_mrt); d->sprite_extrude_pipeline_mrt = NULL; }
        if (d->sprite_extrude_root) { ID3D12RootSignature_Release(d->sprite_extrude_root); d->sprite_extrude_root = NULL; }

        memset(&range, 0, sizeof(range));
        range.RangeType = D3D12_DESCRIPTOR_RANGE_TYPE_SRV;
        range.NumDescriptors = num_desc;
        range.BaseShaderRegister = 3;
        range.OffsetInDescriptorsFromTableStart = 0;
        memset(&normal_range, 0, sizeof(normal_range));
        normal_range.RangeType = D3D12_DESCRIPTOR_RANGE_TYPE_SRV;
        normal_range.NumDescriptors = 1;
        normal_range.BaseShaderRegister = 4;
        normal_range.OffsetInDescriptorsFromTableStart = 0;

        memset(samplers, 0, sizeof(samplers));
        samplers[0].Filter = D3D12_FILTER_MIN_MAG_MIP_LINEAR;
        samplers[0].AddressU = samplers[0].AddressV = samplers[0].AddressW = D3D12_TEXTURE_ADDRESS_MODE_CLAMP;
        samplers[0].ComparisonFunc = D3D12_COMPARISON_FUNC_ALWAYS;
        samplers[0].MaxLOD = D3D12_FLOAT32_MAX;
        samplers[0].ShaderRegister = 0;
        samplers[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;

        samplers[1].Filter = D3D12_FILTER_MIN_MAG_MIP_POINT;
        samplers[1].AddressU = samplers[1].AddressV = samplers[1].AddressW = D3D12_TEXTURE_ADDRESS_MODE_CLAMP;
        samplers[1].ComparisonFunc = D3D12_COMPARISON_FUNC_ALWAYS;
        samplers[1].MaxLOD = D3D12_FLOAT32_MAX;
        samplers[1].ShaderRegister = 1;
        samplers[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;

        samplers[2].Filter = D3D12_FILTER_MIN_MAG_MIP_LINEAR;
        samplers[2].AddressU = samplers[2].AddressV = samplers[2].AddressW = D3D12_TEXTURE_ADDRESS_MODE_WRAP;
        samplers[2].ComparisonFunc = D3D12_COMPARISON_FUNC_ALWAYS;
        samplers[2].MaxLOD = D3D12_FLOAT32_MAX;
        samplers[2].ShaderRegister = 2;
        samplers[2].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;

        samplers[3].Filter = D3D12_FILTER_MIN_MAG_MIP_POINT;
        samplers[3].AddressU = samplers[3].AddressV = samplers[3].AddressW = D3D12_TEXTURE_ADDRESS_MODE_WRAP;
        samplers[3].ComparisonFunc = D3D12_COMPARISON_FUNC_ALWAYS;
        samplers[3].MaxLOD = D3D12_FLOAT32_MAX;
        samplers[3].ShaderRegister = 3;
        samplers[3].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;

        memset(params, 0, sizeof(params));
        params[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        params[0].Constants.Num32BitValues = 10;
        params[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[1].Descriptor.ShaderRegister = 0;
        params[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[2].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[2].Descriptor.ShaderRegister = 1;
        params[2].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[3].ParameterType = D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
        params[3].DescriptorTable.NumDescriptorRanges = 1;
        params[3].DescriptorTable.pDescriptorRanges = &range;
        params[3].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
        params[4].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[4].Descriptor.ShaderRegister = 3;
        params[4].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[4].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[4].Descriptor.ShaderRegister = 2;
        params[4].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[5].ParameterType = D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
        params[5].DescriptorTable.NumDescriptorRanges = 1;
        params[5].DescriptorTable.pDescriptorRanges = &normal_range;
        params[5].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;

        memset(&rs_desc, 0, sizeof(rs_desc));
        rs_desc.NumParameters = 6;
        rs_desc.pParameters = params;
        rs_desc.NumStaticSamplers = 4;
        rs_desc.pStaticSamplers = samplers;
        hr = D3D12SerializeRootSignature(&rs_desc, D3D_ROOT_SIGNATURE_VERSION_1, &sig, &err);
        if (FAILED(hr)) goto fail;
        if (err) { ID3D10Blob_Release(err); err = NULL; }
        hr = ID3D12Device_CreateRootSignature(d->device, 0,
                ID3D10Blob_GetBufferPointer(sig), ID3D10Blob_GetBufferSize(sig),
                &IID_ID3D12RootSignature, (void **)&d->sprite_extrude_root);
        ID3D10Blob_Release(sig); sig = NULL;
        if (FAILED(hr)) goto fail;

        hr = PbeD3DCompile(src, len, NULL, NULL, NULL, "VSSpriteExtrude",
                        vs_target, SceneShaderFlags(vs_target), 0, &vs, &err);
        if (FAILED(hr)) goto fail;
        if (err) { ID3D10Blob_Release(err); err = NULL; }
        hr = PbeD3DCompile(src, len, NULL, NULL, NULL, "PSSpriteExtrude",
                        ps_target, SceneShaderFlags(ps_target), 0, &ps, &err);
        if (FAILED(hr)) goto fail;
        if (err) { ID3D10Blob_Release(err); err = NULL; }
    } else if (!d->sprite_extrude_root) {
        return E_UNEXPECTED;
    }

    SpritePsoSetup(&pso, d->sprite_extrude_root);
    if (!mrt_only) {
        pso.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
        pso.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
        pso.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
        pso.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    }
    hr = CreateScenePso(d, &pso, src, len, "VSSpriteExtrude", "PSSpriteExtrude",
                        vs_target, ps_target, &d->sprite_extrude_pipeline,
                        &d->sprite_extrude_pipeline_mrt, mrt_only);
fail:
    if (sig) ID3D10Blob_Release(sig);
    if (err) ID3D10Blob_Release(err);
    if (vs) ID3D10Blob_Release(vs);
    if (ps) ID3D10Blob_Release(ps);
    return hr;
}

static HRESULT EnsureSpriteExtrudeGpu(DX *d, FrameResources *f, UINT32 need_slots, int *resized)
{
    HRESULT hr;
    UINT32 old_cap = d->gpu_sprite_extrude_capacity;
    if (resized) *resized = 0;
    if (!d->sprite_extrude_pipeline) {
        hr = CreateSpriteExtrudePipeline(d, d->sprite_tier_mode, 0);
        if (FAILED(hr)) return hr;
    } else if (d->lighting_enabled && !d->sprite_extrude_pipeline_mrt) {
        hr = CreateSpriteExtrudePipeline(d, d->sprite_tier_mode, 1);
        if (FAILED(hr)) return hr;
    }
    if (need_slots > old_cap || (!d->sprite_extrude_buffer && need_slots)) {
        UINT32 ncap = DesiredCapacity(need_slots, old_cap);
        ID3D12Resource *nb = NULL;
        if (!ncap) ncap = need_slots;
        UINT64 bytes = (UINT64)ncap * sizeof(PbeExtrude);
        if (bytes / sizeof(PbeExtrude) != (UINT64)ncap) return E_OUTOFMEMORY;
        hr = CreateBufferResource(d, bytes, D3D12_HEAP_TYPE_DEFAULT,
                                  D3D12_RESOURCE_STATE_COPY_DEST, &nb);
        if (FAILED(hr)) return hr;
        RetireResource(d, d->sprite_extrude_buffer, 0);
        d->sprite_extrude_buffer = nb;
        d->gpu_sprite_extrude_capacity = ncap;
        d->sprite_extrude_state = D3D12_RESOURCE_STATE_COPY_DEST;
        if (resized) *resized = 1;
    }
    if (d->gpu_sprite_extrude_capacity && f &&
        (!f->sprite_extrude_upload || f->sprite_extrude_upload_capacity < d->gpu_sprite_extrude_capacity)) {
        UINT32 ucap = d->gpu_sprite_extrude_capacity;
        UINT64 ubytes = (UINT64)ucap * sizeof(PbeExtrude);
        ID3D12Resource *nu = NULL;
        uint8_t *mp = NULL;
        D3D12_RANGE no_read = {0, 0};
        if (ubytes / sizeof(PbeExtrude) != (UINT64)ucap) return E_OUTOFMEMORY;
        hr = CreateBufferResource(d, ubytes, D3D12_HEAP_TYPE_UPLOAD,
                                  D3D12_RESOURCE_STATE_GENERIC_READ, &nu);
        if (FAILED(hr)) return hr;
        hr = ID3D12Resource_Map(nu, 0, &no_read, (void **)&mp);
        if (FAILED(hr)) { ID3D12Resource_Release(nu); return hr; }
        RetireResource(d, f->sprite_extrude_upload, f->sprite_extrude_mapped != NULL);
        f->sprite_extrude_upload = nu;
        f->sprite_extrude_mapped = mp;
        f->sprite_extrude_upload_capacity = ucap;
        if (resized) *resized = 1;
    }
    return S_OK;
}

static void SpritePsoSetup(D3D12_GRAPHICS_PIPELINE_STATE_DESC *pso, ID3D12RootSignature *root)
{
    memset(pso, 0, sizeof(*pso));
    pso->pRootSignature = root;
    /* Blending premoltiplicato: gli sprite trasparenti hanno ZERO aloni o sfondi. */
    pso->BlendState.RenderTarget[0].BlendEnable = TRUE;
    pso->BlendState.RenderTarget[0].SrcBlend = D3D12_BLEND_ONE;
    pso->BlendState.RenderTarget[0].DestBlend = D3D12_BLEND_INV_SRC_ALPHA;
    pso->BlendState.RenderTarget[0].BlendOp = D3D12_BLEND_OP_ADD;
    pso->BlendState.RenderTarget[0].SrcBlendAlpha = D3D12_BLEND_ONE;
    pso->BlendState.RenderTarget[0].DestBlendAlpha = D3D12_BLEND_INV_SRC_ALPHA;
    pso->BlendState.RenderTarget[0].BlendOpAlpha = D3D12_BLEND_OP_ADD;
    pso->BlendState.RenderTarget[0].RenderTargetWriteMask = D3D12_COLOR_WRITE_ENABLE_ALL;
    pso->SampleMask = UINT_MAX;
    pso->RasterizerState.FillMode = D3D12_FILL_MODE_SOLID;
    pso->RasterizerState.CullMode = D3D12_CULL_MODE_NONE;
    pso->RasterizerState.DepthClipEnable = TRUE;
    pso->DepthStencilState.DepthFunc = D3D12_COMPARISON_FUNC_ALWAYS;
    pso->PrimitiveTopologyType = D3D12_PRIMITIVE_TOPOLOGY_TYPE_TRIANGLE;
    pso->NumRenderTargets = 1;
    pso->RTVFormats[0] = DXGI_FORMAT_R8G8B8A8_UNORM;
    pso->SampleDesc.Count = 1;
}

static HRESULT CreateSpriteShadersTier(DX *d, int tier_mode, int mrt_only)
{
    HRESULT hr = S_OK;
    ID3DBlob *sig = NULL, *err = NULL, *vs = NULL, *ps = NULL;
    D3D12_DESCRIPTOR_RANGE range;
    D3D12_DESCRIPTOR_RANGE normal_range;
    D3D12_STATIC_SAMPLER_DESC samplers[4];
    D3D12_ROOT_PARAMETER fast_params[3];
    D3D12_ROOT_PARAMETER sparse_params[5];
    D3D12_ROOT_SIGNATURE_DESC rs_desc;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso;
    D3D12_INPUT_ELEMENT_DESC input[7];
    const UINT num_desc = tier_mode == 2 ? UINT_MAX
                        : (tier_mode == 1 ? SPRITE_TIER2_SLOTS : 1u);
    const char *vs_target = tier_mode > 0 ? "vs_5_1" : "vs_5_0";
    const char *ps_target = tier_mode > 0 ? "ps_5_1" : "ps_5_0";
    const char *fast_src = tier_mode == 2 ? HLSL_SPRITE_FAST_TIER3
                         : (tier_mode == 1 ? HLSL_SPRITE_FAST_TIER2 : HLSL_SPRITE_FAST_TIER1);
    const size_t fast_len = tier_mode == 2 ? sizeof(HLSL_SPRITE_FAST_TIER3) - 1u
                          : (tier_mode == 1 ? sizeof(HLSL_SPRITE_FAST_TIER2) - 1u
                                            : sizeof(HLSL_SPRITE_FAST_TIER1) - 1u);
    const char *sp_src = tier_mode == 2 ? HLSL_SPRITE_SPARSE_TIER3
                       : (tier_mode == 1 ? HLSL_SPRITE_SPARSE_TIER2 : HLSL_SPRITE_SPARSE_TIER1);
    const size_t sp_len = tier_mode == 2 ? sizeof(HLSL_SPRITE_SPARSE_TIER3) - 1u
                        : (tier_mode == 1 ? sizeof(HLSL_SPRITE_SPARSE_TIER2) - 1u
                                          : sizeof(HLSL_SPRITE_SPARSE_TIER1) - 1u);

    if (!mrt_only) {
        ReleaseSpritePipelines(d);

        memset(&range, 0, sizeof(range));
        range.RangeType = D3D12_DESCRIPTOR_RANGE_TYPE_SRV;
        range.NumDescriptors = num_desc;
        range.BaseShaderRegister = 2;
        range.OffsetInDescriptorsFromTableStart = 0;
        memset(&normal_range, 0, sizeof(normal_range));
        normal_range.RangeType = D3D12_DESCRIPTOR_RANGE_TYPE_SRV;
        normal_range.NumDescriptors = 1;
        normal_range.BaseShaderRegister = 3;
        normal_range.OffsetInDescriptorsFromTableStart = 0;

        memset(samplers, 0, sizeof(samplers));
        samplers[0].Filter = D3D12_FILTER_MIN_MAG_MIP_LINEAR;
        samplers[0].AddressU = samplers[0].AddressV = samplers[0].AddressW = D3D12_TEXTURE_ADDRESS_MODE_CLAMP;
        samplers[0].ComparisonFunc = D3D12_COMPARISON_FUNC_ALWAYS;
        samplers[0].MaxLOD = D3D12_FLOAT32_MAX;
        samplers[0].ShaderRegister = 0;
        samplers[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;

        samplers[1].Filter = D3D12_FILTER_MIN_MAG_MIP_POINT;
        samplers[1].AddressU = samplers[1].AddressV = samplers[1].AddressW = D3D12_TEXTURE_ADDRESS_MODE_CLAMP;
        samplers[1].ComparisonFunc = D3D12_COMPARISON_FUNC_ALWAYS;
        samplers[1].MaxLOD = D3D12_FLOAT32_MAX;
        samplers[1].ShaderRegister = 1;
        samplers[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;

        samplers[2].Filter = D3D12_FILTER_MIN_MAG_MIP_LINEAR;
        samplers[2].AddressU = samplers[2].AddressV = samplers[2].AddressW = D3D12_TEXTURE_ADDRESS_MODE_WRAP;
        samplers[2].ComparisonFunc = D3D12_COMPARISON_FUNC_ALWAYS;
        samplers[2].MaxLOD = D3D12_FLOAT32_MAX;
        samplers[2].ShaderRegister = 2;
        samplers[2].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;

        samplers[3].Filter = D3D12_FILTER_MIN_MAG_MIP_POINT;
        samplers[3].AddressU = samplers[3].AddressV = samplers[3].AddressW = D3D12_TEXTURE_ADDRESS_MODE_WRAP;
        samplers[3].ComparisonFunc = D3D12_COMPARISON_FUNC_ALWAYS;
        samplers[3].MaxLOD = D3D12_FLOAT32_MAX;
        samplers[3].ShaderRegister = 3;
        samplers[3].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;

        /* 1) Fast IA pipeline */
        memset(fast_params, 0, sizeof(fast_params));
        fast_params[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        fast_params[0].Constants.Num32BitValues = 8;
        fast_params[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        fast_params[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
        fast_params[1].DescriptorTable.NumDescriptorRanges = 1;
        fast_params[1].DescriptorTable.pDescriptorRanges = &range;
        fast_params[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
        fast_params[2].ParameterType = D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
        fast_params[2].DescriptorTable.NumDescriptorRanges = 1;
        fast_params[2].DescriptorTable.pDescriptorRanges = &normal_range;
        fast_params[2].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;

        memset(&rs_desc, 0, sizeof(rs_desc));
        rs_desc.NumParameters = 3;
        rs_desc.pParameters = fast_params;
        rs_desc.NumStaticSamplers = 4;
        rs_desc.pStaticSamplers = samplers;
        rs_desc.Flags = D3D12_ROOT_SIGNATURE_FLAG_ALLOW_INPUT_ASSEMBLER_INPUT_LAYOUT;
        hr = D3D12SerializeRootSignature(&rs_desc, D3D_ROOT_SIGNATURE_VERSION_1, &sig, &err);
        if (FAILED(hr)) goto fail;
        if (err) { ID3D10Blob_Release(err); err = NULL; }
        hr = ID3D12Device_CreateRootSignature(d->device, 0,
                ID3D10Blob_GetBufferPointer(sig), ID3D10Blob_GetBufferSize(sig),
                &IID_ID3D12RootSignature, (void **)&d->sprite_fast_root);
        ID3D10Blob_Release(sig); sig = NULL;
        if (FAILED(hr)) goto fail;

        hr = PbeD3DCompile(fast_src, fast_len, NULL, NULL, NULL, "VSSpriteFast",
                        vs_target, SceneShaderFlags(vs_target), 0, &vs, &err);
        if (FAILED(hr)) goto fail;
        if (err) { ID3D10Blob_Release(err); err = NULL; }
        hr = PbeD3DCompile(fast_src, fast_len, NULL, NULL, NULL, "PSSprite",
                        ps_target, SceneShaderFlags(ps_target), 0, &ps, &err);
        if (FAILED(hr)) goto fail;
        if (err) { ID3D10Blob_Release(err); err = NULL; }
    } else if (!d->sprite_fast_root || !d->sprite_root) {
        return E_UNEXPECTED;
    }

    memset(input, 0, sizeof(input));
    input[0].SemanticName = "POSITION";
    input[0].Format = DXGI_FORMAT_R32G32B32A32_FLOAT;
    input[0].AlignedByteOffset = 0;
    input[0].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
    input[0].InstanceDataStepRate = 1;
    input[1].SemanticName = "COLOR";
    input[1].Format = DXGI_FORMAT_R8G8B8A8_UNORM;
    input[1].AlignedByteOffset = 16;
    input[1].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
    input[1].InstanceDataStepRate = 1;
    input[2].SemanticName = "TEXCOORD";
    input[2].SemanticIndex = 0;
    input[2].Format = DXGI_FORMAT_R32_UINT;
    input[2].AlignedByteOffset = 20;
    input[2].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
    input[2].InstanceDataStepRate = 1;
    input[3].SemanticName = "TEXCOORD";
    input[3].SemanticIndex = 1;
    input[3].Format = DXGI_FORMAT_R16G16_UNORM;
    input[3].AlignedByteOffset = 24;
    input[3].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
    input[3].InstanceDataStepRate = 1;
    input[4].SemanticName = "TEXCOORD";
    input[4].SemanticIndex = 2;
    input[4].Format = DXGI_FORMAT_R16G16_UNORM;
    input[4].AlignedByteOffset = 28;
    input[4].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
    input[4].InstanceDataStepRate = 1;
    input[5].SemanticName = "TEXCOORD";
    input[5].SemanticIndex = 3;
    input[5].Format = DXGI_FORMAT_R32_FLOAT;
    input[5].AlignedByteOffset = 32;
    input[5].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
    input[5].InstanceDataStepRate = 1;
    input[6].SemanticName = "TEXCOORD";
    input[6].SemanticIndex = 4;
    input[6].Format = DXGI_FORMAT_R32_UINT;
    input[6].AlignedByteOffset = 36;
    input[6].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
    input[6].InstanceDataStepRate = 1;

    SpritePsoSetup(&pso, d->sprite_fast_root);
    pso.InputLayout.pInputElementDescs = input;
    pso.InputLayout.NumElements = 7;
    if (!mrt_only) {
        pso.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
        pso.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
        pso.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
        pso.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    }
    hr = CreateScenePso(d, &pso, fast_src, fast_len, "VSSpriteFast", "PSSprite", vs_target, ps_target, &d->sprite_fast_pipeline, &d->sprite_fast_pipeline_mrt, mrt_only);
    if (SUCCEEDED(hr))
        hr = CreateSceneBlendPsos(d, &pso, 1, fast_src, fast_len, "VSSpriteFast", "PSSprite", vs_target, ps_target, d->sprite_fast_pipeline_blend, d->sprite_fast_pipeline_blend_mrt, mrt_only);
    if (vs) { ID3D10Blob_Release(vs); vs = NULL; }
    if (ps) { ID3D10Blob_Release(ps); ps = NULL; }
    if (FAILED(hr)) goto fail;

    if (!mrt_only) {
        /* 2) Sparse StructuredBuffer pipeline */
        memset(sparse_params, 0, sizeof(sparse_params));
        sparse_params[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        sparse_params[0].Constants.Num32BitValues = 10;
        sparse_params[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        sparse_params[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        sparse_params[1].Descriptor.ShaderRegister = 0;
        sparse_params[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        sparse_params[2].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        sparse_params[2].Descriptor.ShaderRegister = 1;
        sparse_params[2].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        sparse_params[3].ParameterType = D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
        sparse_params[3].DescriptorTable.NumDescriptorRanges = 1;
        sparse_params[3].DescriptorTable.pDescriptorRanges = &range;
        sparse_params[3].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
        sparse_params[4].ParameterType = D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
        sparse_params[4].DescriptorTable.NumDescriptorRanges = 1;
        sparse_params[4].DescriptorTable.pDescriptorRanges = &normal_range;
        sparse_params[4].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;

        memset(&rs_desc, 0, sizeof(rs_desc));
        rs_desc.NumParameters = 5;
        rs_desc.pParameters = sparse_params;
        rs_desc.NumStaticSamplers = 4;
        rs_desc.pStaticSamplers = samplers;
        hr = D3D12SerializeRootSignature(&rs_desc, D3D_ROOT_SIGNATURE_VERSION_1, &sig, &err);
        if (FAILED(hr)) goto fail;
        if (err) { ID3D10Blob_Release(err); err = NULL; }
        hr = ID3D12Device_CreateRootSignature(d->device, 0,
                ID3D10Blob_GetBufferPointer(sig), ID3D10Blob_GetBufferSize(sig),
                &IID_ID3D12RootSignature, (void **)&d->sprite_root);
        ID3D10Blob_Release(sig); sig = NULL;
        if (FAILED(hr)) goto fail;

        hr = PbeD3DCompile(sp_src, sp_len, NULL, NULL, NULL, "VSSprite",
                        vs_target, SceneShaderFlags(vs_target), 0, &vs, &err);
        if (FAILED(hr)) goto fail;
        if (err) { ID3D10Blob_Release(err); err = NULL; }
        hr = PbeD3DCompile(sp_src, sp_len, NULL, NULL, NULL, "PSSprite",
                        ps_target, SceneShaderFlags(ps_target), 0, &ps, &err);
        if (FAILED(hr)) goto fail;
        if (err) { ID3D10Blob_Release(err); err = NULL; }
    }

    SpritePsoSetup(&pso, d->sprite_root);
    if (!mrt_only) {
        pso.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
        pso.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
        pso.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
        pso.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    }
    hr = CreateScenePso(d, &pso, sp_src, sp_len, "VSSprite", "PSSprite", vs_target, ps_target, &d->sprite_pipeline, &d->sprite_pipeline_mrt, mrt_only);
    if (SUCCEEDED(hr))
        hr = CreateSceneBlendPsos(d, &pso, 1, sp_src, sp_len, "VSSprite", "PSSprite", vs_target, ps_target, d->sprite_pipeline_blend, d->sprite_pipeline_blend_mrt, mrt_only);
    if (vs) { ID3D10Blob_Release(vs); vs = NULL; }
    if (ps) { ID3D10Blob_Release(ps); ps = NULL; }
    if (FAILED(hr)) goto fail;

    if (!mrt_only) {
        d->sprite_tier_mode = tier_mode;
        d->sprite_bindless = tier_mode > 0 ? 1 : 0;
        d->sprite_pipelines_ready = 1;
    }
    return S_OK;

fail:
    if (sig) ID3D10Blob_Release(sig);
    if (err) ID3D10Blob_Release(err);
    if (vs) ID3D10Blob_Release(vs);
    if (ps) ID3D10Blob_Release(ps);
    if (!mrt_only) ReleaseSpritePipelines(d);
    return hr;
}

static HRESULT CreateDummySpriteTex(DX *d)
{
    D3D12_HEAP_PROPERTIES hp;
    D3D12_RESOURCE_DESC rd;
    HRESULT hr;
    if (d->sprite_dummy_tex) return S_OK;
    memset(&hp, 0, sizeof(hp));
    memset(&rd, 0, sizeof(rd));
    hp.Type = D3D12_HEAP_TYPE_DEFAULT;
    hp.CreationNodeMask = 1;
    hp.VisibleNodeMask = 1;
    rd.Dimension = D3D12_RESOURCE_DIMENSION_TEXTURE2D;
    rd.Width = 1; rd.Height = 1;
    rd.DepthOrArraySize = 1; rd.MipLevels = 1;
    rd.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
    rd.SampleDesc.Count = 1;
    rd.Layout = D3D12_TEXTURE_LAYOUT_UNKNOWN;
    hr = ID3D12Device_CreateCommittedResource(d->device, &hp, D3D12_HEAP_FLAG_NONE, &rd,
            D3D12_RESOURCE_STATE_COPY_DEST, NULL, &IID_ID3D12Resource,
            (void **)&d->sprite_dummy_tex);
    if (SUCCEEDED(hr)) d->sprite_dummy_state = D3D12_RESOURCE_STATE_COPY_DEST;
    return hr;
}

static HRESULT EnsureSpritePipelines(DX *d)
{
    D3D12_FEATURE_DATA_D3D12_OPTIONS opts;
    HRESULT hr;
    if (d->sprite_pipelines_ready) return S_OK;
    hr = CreateDummySpriteTex(d);
    if (FAILED(hr)) return hr;
    d->sprite_srv_stride = ID3D12Device_GetDescriptorHandleIncrementSize(
        d->device, D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV);

    memset(&opts, 0, sizeof(opts));
    if (SUCCEEDED(ID3D12Device_CheckFeatureSupport(d->device, D3D12_FEATURE_D3D12_OPTIONS,
                                                   &opts, sizeof(opts)))) {
        if (opts.ResourceBindingTier >= D3D12_RESOURCE_BINDING_TIER_3) {
            if (SUCCEEDED(CreateSpriteShadersTier(d, 2, 0))) return S_OK;
        }
        if (opts.ResourceBindingTier >= D3D12_RESOURCE_BINDING_TIER_2) {
            if (SUCCEEDED(CreateSpriteShadersTier(d, 1, 0))) return S_OK;
        }
    }
    return CreateSpriteShadersTier(d, 0, 0);
}

static void SpriteWriteSrv(DX *d, UINT32 index, ID3D12Resource *tex, UINT32 mip_levels)
{
    D3D12_SHADER_RESOURCE_VIEW_DESC sv;
    D3D12_CPU_DESCRIPTOR_HANDLE h;
    memset(&sv, 0, sizeof(sv));
    sv.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
    sv.ViewDimension = D3D12_SRV_DIMENSION_TEXTURE2D;
    sv.Shader4ComponentMapping = D3D12_DEFAULT_SHADER_4_COMPONENT_MAPPING;
    sv.Texture2D.MipLevels = mip_levels;
    h.ptr = ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->sprite_srv_heap).ptr +
            (SIZE_T)index * d->sprite_srv_stride;
    ID3D12Device_CreateShaderResourceView(d->device, tex, &sv, h);
}

static HRESULT EnsureSpriteSrvHeap(DX *d, UINT32 need_slots)
{
    D3D12_DESCRIPTOR_HEAP_DESC hd;
    ID3D12DescriptorHeap *heap = NULL;
    UINT32 cap;
    HRESULT hr;
    if (!need_slots) need_slots = 1u;
    if (d->limit_sprite_slots && (UINT64)need_slots > d->limit_sprite_slots)
        return E_OUTOFMEMORY;
    if (d->sprite_srv_heap && need_slots <= d->sprite_srv_capacity) return S_OK;
    if (!WaitAll(d)) {
        HRESULT e = GetLastHRESULT(d);
        return FAILED(e) ? e : E_FAIL;
    }
    cap = d->sprite_srv_capacity ? d->sprite_srv_capacity
        : (d->sprite_bindless ? 256u : 64u);
    if (d->sprite_tier_mode == 1 && cap < SPRITE_TIER2_SLOTS && need_slots <= SPRITE_TIER2_SLOTS)
        cap = SPRITE_TIER2_SLOTS;
    while (cap < need_slots) {
        if (cap > UINT32_MAX / 2u) return E_OUTOFMEMORY;
        cap *= 2u;
    }
    if (d->limit_sprite_slots && (UINT64)cap > d->limit_sprite_slots)
        cap = (UINT32)d->limit_sprite_slots;
    memset(&hd, 0, sizeof(hd));
    hd.Type = D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV;
    hd.NumDescriptors = cap;
    hd.Flags = D3D12_DESCRIPTOR_HEAP_FLAG_SHADER_VISIBLE;
    hr = ID3D12Device_CreateDescriptorHeap(d->device, &hd,
            &IID_ID3D12DescriptorHeap, (void **)&heap);
    if (FAILED(hr)) return hr;
    if (d->sprite_srv_heap) ID3D12DescriptorHeap_Release(d->sprite_srv_heap);
    d->sprite_srv_heap = heap;
    d->sprite_srv_capacity = cap;
    for (UINT32 i = 0; i < cap; ++i) {
        if (i < d->sprite_gpu_tex_cap && d->sprite_gpu_tex[i]) {
            D3D12_RESOURCE_DESC desc = ID3D12Resource_GetDesc(d->sprite_gpu_tex[i]);
            SpriteWriteSrv(d, i, d->sprite_gpu_tex[i], desc.MipLevels);
        } else {
            SpriteWriteSrv(d, i, d->sprite_dummy_tex, 1u);
        }
    }
    return S_OK;
}

static HRESULT EnsureSpriteTexUpload(DX *d, FrameResources *f, UINT64 bytes)
{
    D3D12_RANGE no_read = {0, 0};
    UINT64 size = 1u << 20;
    HRESULT hr;
    if (!bytes) return S_OK;
    if (f->sprite_tex_upload_bytes >= bytes) return S_OK;
    while (size < bytes) {
        if (size > UINT64_MAX / 2u) return E_OUTOFMEMORY;
        size <<= 1;
    }
    if (f->sprite_tex_upload) {
        if (f->sprite_tex_mapped) ID3D12Resource_Unmap(f->sprite_tex_upload, 0, NULL);
        ID3D12Resource_Release(f->sprite_tex_upload);
        f->sprite_tex_upload = NULL; f->sprite_tex_mapped = NULL;
        f->sprite_tex_upload_bytes = 0;
    }
    hr = CreateBufferResource(d, size, D3D12_HEAP_TYPE_UPLOAD,
                              D3D12_RESOURCE_STATE_GENERIC_READ, &f->sprite_tex_upload);
    if (FAILED(hr)) return hr;
    hr = ID3D12Resource_Map(f->sprite_tex_upload, 0, &no_read, (void **)&f->sprite_tex_mapped);
    if (FAILED(hr)) {
        ID3D12Resource_Release(f->sprite_tex_upload);
        f->sprite_tex_upload = NULL; f->sprite_tex_mapped = NULL;
        return hr;
    }
    f->sprite_tex_upload_bytes = size;
    return S_OK;
}

static HRESULT ResizeSpriteBuffers(DX *d, UINT32 inst_cap, UINT32 ord_cap)
{
    HRESULT hr = S_OK;
    ID3D12Resource *new_inst = NULL, *new_ord = NULL;
    FrameResources up[FRAME_COUNT];
    UINT64 inst_bytes = (UINT64)inst_cap * PBE_SPRITE_RECORD_BYTES;
    UINT64 ord_off = (inst_bytes + 255u) & ~UINT64_C(255);
    UINT64 ord_bytes = (UINT64)ord_cap * sizeof(UINT32);
    UINT64 total = ord_off + ord_bytes;
    memset(up, 0, sizeof(up));
    if (total < ord_off) return E_OUTOFMEMORY;
    if (inst_cap) {
        hr = CreateBufferResource(d, inst_bytes, D3D12_HEAP_TYPE_DEFAULT,
                                  D3D12_RESOURCE_STATE_COPY_DEST, &new_inst);
        if (FAILED(hr)) goto fail;
    }
    if (ord_cap) {
        hr = CreateBufferResource(d, ord_bytes, D3D12_HEAP_TYPE_DEFAULT,
                                  D3D12_RESOURCE_STATE_COPY_DEST, &new_ord);
        if (FAILED(hr)) goto fail;
    }
    for (UINT32 i = 0; i < FRAME_COUNT && total; ++i) {
        D3D12_RANGE no_read = {0, 0};
        hr = CreateBufferResource(d, total, D3D12_HEAP_TYPE_UPLOAD,
                                  D3D12_RESOURCE_STATE_GENERIC_READ, &up[i].sprite_upload);
        if (FAILED(hr)) goto fail;
        hr = ID3D12Resource_Map(up[i].sprite_upload, 0, &no_read, (void **)&up[i].sprite_mapped);
        if (FAILED(hr)) goto fail;
    }
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        FrameResources *f = &d->frames[i];
        ID3D12Resource *old_up = f->sprite_upload;
        int unmap = f->sprite_mapped != NULL;
        f->sprite_upload = up[i].sprite_upload;
        f->sprite_mapped = up[i].sprite_mapped;
        up[i].sprite_upload = NULL; up[i].sprite_mapped = NULL;
        RetireResource(d, old_up, unmap);
    }
    RetireResource(d, d->sprite_buffer, 0);
    RetireResource(d, d->sprite_order_buffer, 0);
    d->sprite_buffer = new_inst;
    d->sprite_order_buffer = new_ord;
    d->gpu_sprite_capacity = inst_cap;
    d->gpu_sprite_order_capacity = ord_cap;
    d->sprite_state = D3D12_RESOURCE_STATE_COPY_DEST;
    d->sprite_order_state = D3D12_RESOURCE_STATE_COPY_DEST;
    d->sprite_default_synced = 0;
    d->sprite_order_gpu_synced = 0;
    return S_OK;
fail:
    if (new_inst) ID3D12Resource_Release(new_inst);
    if (new_ord) ID3D12Resource_Release(new_ord);
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        if (up[i].sprite_upload) {
            if (up[i].sprite_mapped) ID3D12Resource_Unmap(up[i].sprite_upload, 0, NULL);
            ID3D12Resource_Release(up[i].sprite_upload);
        }
    }
    return hr;
}

static HRESULT EnsureSpriteBuffers(DX *d, UINT32 need_inst, UINT32 need_ord, int *resized)
{
    UINT32 old_inst = d->gpu_sprite_capacity, old_ord = d->gpu_sprite_order_capacity;
    UINT32 new_inst = DesiredCapacityMin(need_inst, old_inst, d->reserve_sprites);
    UINT32 new_ord = DesiredCapacityMin(need_ord, old_ord, d->reserve_sprites);
    HRESULT hr;
    *resized = 0;
    if ((need_inst && !new_inst) || (need_ord && !new_ord)) return E_OUTOFMEMORY;
    if (new_inst == old_inst && new_ord == old_ord) return S_OK;
    hr = ResizeSpriteBuffers(d, new_inst, new_ord);
    if (FAILED(hr) && new_inst <= old_inst && new_ord <= old_ord) return S_OK;
    if (SUCCEEDED(hr)) *resized = 1;
    return hr;
}

static UINT64 CalcTexUploadBytes(UINT32 w, UINT32 h, UINT32 mips)
{
    UINT64 total = 0;
    UINT32 mw = w, mh = h;
    for (UINT32 m = 0; m < mips; ++m) {
        UINT64 pitch = (((UINT64)mw * 4u) + 255u) & ~UINT64_C(255);
        total = (total + 511u) & ~UINT64_C(511);
        total += pitch * mh;
        mw = mw > 1u ? mw >> 1 : 1u;
        mh = mh > 1u ? mh >> 1 : 1u;
    }
    return (total + 511u) & ~UINT64_C(511);
}

static void PackSpriteSlot(const PbeSpriteScene *s, UINT32 slot, uint8_t *dst)
{
    PbeSpriteGpu g;
    if (s->order_pos[slot] < 0) {
        memset(&g, 0, sizeof(g));
        g.tex_flags = PBE_SPRITE_DEAD;
        memcpy(dst, &g, sizeof(g));
        return;
    }
    g.x = (s->borrow_active && s->borrow_x) ? s->borrow_x[slot] : s->x[slot];
    g.y = (s->borrow_active && s->borrow_y) ? s->borrow_y[slot] : s->y[slot];
    g.w = s->w[slot];
    g.h = s->h[slot];
    g.rgba = (s->borrow_active && s->borrow_rgba8) ? s->borrow_rgba8[slot]
           : (s->rgba8_valid ? s->rgba8[slot]
              : RectPackRGBA8(s->r[slot], s->g[slot], s->b[slot], s->a[slot]));
    g.tex_flags = (s->tex_id[slot] & 0x00FFFFFFu) | ((s->flags[slot] & 0x7Fu) << 24);
    g.uv0 = s->uv0[slot];
    g.uv1 = s->uv1[slot];
    g.rotation = s->rotation[slot];
    g.normal_tex_id = s->normal_tex_id[slot];
    memcpy(dst, &g, sizeof(g));
}

/* Trasposizione SSE2 4 sprite per iterazione: scritture sequenziali da 16 byte. */
static void PackSpriteRangeVisible(const PbeSpriteScene *s, UINT32 count, uint8_t *map)
{
    const float * restrict x = (s->borrow_active && s->borrow_x) ? s->borrow_x : s->x;
    const float * restrict y = (s->borrow_active && s->borrow_y) ? s->borrow_y : s->y;
    const float * restrict w = s->w;
    const float * restrict h = s->h;
    const uint32_t * restrict rgba = (s->borrow_active && s->borrow_rgba8) ? s->borrow_rgba8
                                   : (s->rgba8_valid ? s->rgba8 : NULL);
    const uint32_t * restrict tid = s->tex_id;
    const uint32_t * restrict fl = s->flags;
    const uint32_t * restrict uv0 = s->uv0;
    const uint32_t * restrict uv1 = s->uv1;
    const __m128i mask_tid = _mm_set1_epi32(0x00FFFFFF);
    const __m128i mask_fl = _mm_set1_epi32(0x7F);
    UINT32 i = 0u;

    for (; i + 4u <= count; i += 4u) {
        __m128 a0 = _mm_loadu_ps(x + i);
        __m128 a1 = _mm_loadu_ps(y + i);
        __m128 a2 = _mm_loadu_ps(w + i);
        __m128 a3 = _mm_loadu_ps(h + i);
        __m128i b0 = rgba ? _mm_loadu_si128((const __m128i *)(rgba + i))
                          : RectPackRGBA8x4(s->r + i, s->g + i, s->b + i, s->a + i);
        __m128i vtid = _mm_and_si128(_mm_loadu_si128((const __m128i *)(tid + i)), mask_tid);
        __m128i vfl = _mm_slli_epi32(
            _mm_and_si128(_mm_loadu_si128((const __m128i *)(fl + i)), mask_fl), 24);
        __m128i b1 = _mm_or_si128(vtid, vfl);
        __m128i b2 = _mm_loadu_si128((const __m128i *)(uv0 + i));
        __m128i b3 = _mm_loadu_si128((const __m128i *)(uv1 + i));
        __m128i t0, t1, t2, t3, q0, q1, q2, q3;
        float positions[16];
        uint32_t attributes[16];

        _MM_TRANSPOSE4_PS(a0, a1, a2, a3);
        t0 = _mm_unpacklo_epi32(b0, b1);
        t1 = _mm_unpackhi_epi32(b0, b1);
        t2 = _mm_unpacklo_epi32(b2, b3);
        t3 = _mm_unpackhi_epi32(b2, b3);
        q0 = _mm_unpacklo_epi64(t0, t2);
        q1 = _mm_unpackhi_epi64(t0, t2);
        q2 = _mm_unpacklo_epi64(t1, t3);
        q3 = _mm_unpackhi_epi64(t1, t3);

        _mm_storeu_ps(positions + 0, a0);
        _mm_storeu_ps(positions + 4, a1);
        _mm_storeu_ps(positions + 8, a2);
        _mm_storeu_ps(positions + 12, a3);
        _mm_storeu_si128((__m128i *)(attributes + 0), q0);
        _mm_storeu_si128((__m128i *)(attributes + 4), q1);
        _mm_storeu_si128((__m128i *)(attributes + 8), q2);
        _mm_storeu_si128((__m128i *)(attributes + 12), q3);
        for (UINT32 j = 0u; j < 4u; ++j) {
            uint8_t *record = map + (size_t)(i + j) * PBE_SPRITE_RECORD_BYTES;
            memcpy(record, positions + j * 4u, 4u * sizeof(float));
            memcpy(record + 16u, attributes + j * 4u, 4u * sizeof(uint32_t));
            memcpy(record + 32u, &s->rotation[i + j], sizeof(float));
            memcpy(record + 36u, &s->normal_tex_id[i + j], sizeof(uint32_t));
        }
    }
    for (; i < count; ++i)
        PackSpriteSlot(s, i, map + (size_t)i * PBE_SPRITE_RECORD_BYTES);
}

static void RecordSpriteInstCopy(ID3D12GraphicsCommandList *list, DX *d,
                                 FrameResources *f, UINT32 first, UINT32 end)
{
    UINT64 off = (UINT64)first * PBE_SPRITE_RECORD_BYTES;
    UINT64 bytes = (UINT64)(end - first) * PBE_SPRITE_RECORD_BYTES;
    if (bytes)
        ID3D12GraphicsCommandList_CopyBufferRegion(list, d->sprite_buffer, off,
                                                   f->sprite_upload, off, bytes);
}

typedef struct DirtyTexSpec {
    UINT32 tex_id;
    UINT32 width;
    UINT32 height;
    UINT32 mip_levels;
    UINT32 gen;
    uint8_t live;
    uint8_t had_pixels;
} DirtyTexSpec;

static HRESULT SpritePrepareTextures(DX *d, FrameResources *f)
{
    PbeSpriteScene *s = d->sp;
    ID3D12GraphicsCommandList *list = f->list;
    UINT32 need_tex = 0u, dirty_count = 0u;
    DirtyTexSpec stack_specs[32];
    DirtyTexSpec *specs = stack_specs;
    UINT64 total_upload = 0u;
    HRESULT hr = S_OK;
    int need_wait_for_reuse = 0;

    d->sprite_uploaded_count = 0u;
    EnterCriticalSection(&s->lock);
    if (!s->tex_dirty && d->sprite_dummy_state == D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE) {
        LeaveCriticalSection(&s->lock);
        return S_OK;
    }
    need_tex = s->tex_count;
    for (UINT32 i = 0; i < need_tex; ++i)
        if (s->textures[i].gpu_dirty) ++dirty_count;

    if (dirty_count > 32u) {
        specs = (DirtyTexSpec *)malloc((size_t)dirty_count * sizeof(DirtyTexSpec));
        if (!specs) { LeaveCriticalSection(&s->lock); return E_OUTOFMEMORY; }
    }
    {
        UINT32 k = 0u;
        for (UINT32 i = 0; i < need_tex; ++i) {
            if (!s->textures[i].gpu_dirty) continue;
            specs[k].tex_id = i;
            specs[k].width = s->textures[i].width;
            specs[k].height = s->textures[i].height;
            specs[k].mip_levels = s->textures[i].mip_levels;
            specs[k].gen = s->textures[i].gen;
            specs[k].live = s->textures[i].live;
            specs[k].had_pixels = (s->textures[i].live && s->textures[i].pixels) ? 1u : 0u;
            if (specs[k].had_pixels) {
                UINT64 b = CalcTexUploadBytes(specs[k].width, specs[k].height, specs[k].mip_levels);
                if (total_upload > UINT64_MAX - b) {
                    LeaveCriticalSection(&s->lock);
                    if (specs != stack_specs) free(specs);
                    return E_OUTOFMEMORY;
                }
                total_upload += b;
            }
            ++k;
        }
    }
    LeaveCriticalSection(&s->lock);

    if (d->sprite_dummy_state == D3D12_RESOURCE_STATE_COPY_DEST)
        total_upload += 512u;

    /* Tier 2 bounded non supporta > SPRITE_TIER2_SLOTS nel table array: passa a Tier 1.
       Su Tier 3 (sprite_tier_mode == 2) lo heap bindless e' illimitato dinamicamente. */
    if (d->sprite_tier_mode == 1 && need_tex > SPRITE_TIER2_SLOTS) {
        D3D12_FEATURE_DATA_D3D12_OPTIONS opts;
        memset(&opts, 0, sizeof(opts));
        if (FAILED(ID3D12Device_CheckFeatureSupport(d->device, D3D12_FEATURE_D3D12_OPTIONS,
                                                    &opts, sizeof(opts))) ||
            opts.ResourceBindingTier < D3D12_RESOURCE_BINDING_TIER_3) {
            if (!WaitAll(d)) { hr = GetLastHRESULT(d); goto done; }
            hr = CreateSpriteShadersTier(d, 0, 0);
            if (FAILED(hr)) goto done;
        }
    }

    hr = EnsureSpriteSrvHeap(d, need_tex);
    if (FAILED(hr)) goto done;

    if (dirty_count > d->sprite_uploaded_cap) {
        UINT32 new_cap = NextPowerOfTwo(dirty_count);
        UINT32 *nids;
        UINT32 *ngens;
        D3D12_RESOURCE_STATES *nstates;
        if (!new_cap) { hr = E_OUTOFMEMORY; goto done; }
        nids = (UINT32 *)realloc(d->sprite_uploaded_ids, (size_t)new_cap * sizeof(UINT32));
        ngens = (UINT32 *)realloc(d->sprite_uploaded_gens, (size_t)new_cap * sizeof(UINT32));
        nstates = (D3D12_RESOURCE_STATES *)realloc(
            d->sprite_uploaded_old_states, (size_t)new_cap * sizeof(D3D12_RESOURCE_STATES));
        if (nids) d->sprite_uploaded_ids = nids;
        if (ngens) d->sprite_uploaded_gens = ngens;
        if (nstates) d->sprite_uploaded_old_states = nstates;
        if (!nids || !ngens || !nstates) { hr = E_OUTOFMEMORY; goto done; }
        d->sprite_uploaded_cap = new_cap;
    }

    if (need_tex > d->sprite_gpu_tex_cap) {
        UINT32 new_cap = NextPowerOfTwo(need_tex);
        ID3D12Resource **nt;
        D3D12_RESOURCE_STATES *ns;
        UINT32 *ng;
        if (!new_cap) { hr = E_OUTOFMEMORY; goto done; }
        nt = (ID3D12Resource **)realloc(d->sprite_gpu_tex, (size_t)new_cap * sizeof(ID3D12Resource *));
        ns = (D3D12_RESOURCE_STATES *)realloc(d->sprite_gpu_tex_state, (size_t)new_cap * sizeof(D3D12_RESOURCE_STATES));
        ng = (UINT32 *)realloc(d->sprite_gpu_tex_gen, (size_t)new_cap * sizeof(UINT32));
        if (!nt || !ns || !ng) {
            if (nt) d->sprite_gpu_tex = nt;
            if (ns) d->sprite_gpu_tex_state = ns;
            if (ng) d->sprite_gpu_tex_gen = ng;
            hr = E_OUTOFMEMORY; goto done;
        }
        memset(nt + d->sprite_gpu_tex_cap, 0, (size_t)(new_cap - d->sprite_gpu_tex_cap) * sizeof(ID3D12Resource *));
        memset(ns + d->sprite_gpu_tex_cap, 0, (size_t)(new_cap - d->sprite_gpu_tex_cap) * sizeof(D3D12_RESOURCE_STATES));
        memset(ng + d->sprite_gpu_tex_cap, 0, (size_t)(new_cap - d->sprite_gpu_tex_cap) * sizeof(UINT32));
        d->sprite_gpu_tex = nt;
        d->sprite_gpu_tex_state = ns;
        d->sprite_gpu_tex_gen = ng;
        d->sprite_gpu_tex_cap = new_cap;
    }

    for (UINT32 k = 0; k < dirty_count; ++k) {
        UINT32 id = specs[k].tex_id;
        if (d->sprite_gpu_tex[id] && d->sprite_gpu_tex_gen[id] != specs[k].gen) {
            need_wait_for_reuse = 1;
            break;
        }
    }
    if (need_wait_for_reuse && !WaitAll(d)) {
        hr = GetLastHRESULT(d); goto done;
    }

    for (UINT32 k = 0; k < dirty_count; ++k) {
        UINT32 id = specs[k].tex_id;
        if (!specs[k].live) {
            if (d->sprite_gpu_tex[id]) {
                ID3D12Resource_Release(d->sprite_gpu_tex[id]);
                d->sprite_gpu_tex[id] = NULL;
                d->sprite_gpu_tex_gen[id] = specs[k].gen;
                SpriteWriteSrv(d, id, d->sprite_dummy_tex, 1u);
            }
            continue;
        }
        if (!d->sprite_gpu_tex[id] || d->sprite_gpu_tex_gen[id] != specs[k].gen) {
            D3D12_HEAP_PROPERTIES hp;
            D3D12_RESOURCE_DESC rd;
            if (d->sprite_gpu_tex[id]) {
                ID3D12Resource_Release(d->sprite_gpu_tex[id]);
                d->sprite_gpu_tex[id] = NULL;
            }
            memset(&hp, 0, sizeof(hp));
            memset(&rd, 0, sizeof(rd));
            hp.Type = D3D12_HEAP_TYPE_DEFAULT;
            hp.CreationNodeMask = 1;
            hp.VisibleNodeMask = 1;
            rd.Dimension = D3D12_RESOURCE_DIMENSION_TEXTURE2D;
            rd.Width = specs[k].width;
            rd.Height = specs[k].height;
            rd.DepthOrArraySize = 1;
            rd.MipLevels = (UINT16)specs[k].mip_levels;
            rd.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
            rd.SampleDesc.Count = 1;
            rd.Layout = D3D12_TEXTURE_LAYOUT_UNKNOWN;
            hr = ID3D12Device_CreateCommittedResource(d->device, &hp, D3D12_HEAP_FLAG_NONE, &rd,
                    D3D12_RESOURCE_STATE_COPY_DEST, NULL, &IID_ID3D12Resource,
                    (void **)&d->sprite_gpu_tex[id]);
            if (FAILED(hr)) goto done;
            d->sprite_gpu_tex_state[id] = D3D12_RESOURCE_STATE_COPY_DEST;
            d->sprite_gpu_tex_gen[id] = specs[k].gen;
            SpriteWriteSrv(d, id, d->sprite_gpu_tex[id], specs[k].mip_levels);
        }
    }

    hr = EnsureSpriteTexUpload(d, f, total_upload);
    if (FAILED(hr)) goto done;

    d->rollback_sprite_dummy_state = d->sprite_dummy_state;
    d->rollback_sprite_dummy_valid = 1;

    {
        UINT64 up_off = 0u;
        if (d->sprite_dummy_state == D3D12_RESOURCE_STATE_COPY_DEST) {
            D3D12_TEXTURE_COPY_LOCATION dst, src;
            memset(f->sprite_tex_mapped, 0, 4u);
            memset(&dst, 0, sizeof(dst));
            memset(&src, 0, sizeof(src));
            dst.pResource = d->sprite_dummy_tex;
            dst.Type = D3D12_TEXTURE_COPY_TYPE_SUBRESOURCE_INDEX;
            src.pResource = f->sprite_tex_upload;
            src.Type = D3D12_TEXTURE_COPY_TYPE_PLACED_FOOTPRINT;
            src.PlacedFootprint.Offset = 0;
            src.PlacedFootprint.Footprint.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
            src.PlacedFootprint.Footprint.Width = 1;
            src.PlacedFootprint.Footprint.Height = 1;
            src.PlacedFootprint.Footprint.Depth = 1;
            src.PlacedFootprint.Footprint.RowPitch = 256;
            ID3D12GraphicsCommandList_CopyTextureRegion(list, &dst, 0, 0, 0, &src, NULL);
            Transition(list, d->sprite_dummy_tex, D3D12_RESOURCE_STATE_COPY_DEST,
                       D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE);
            d->sprite_dummy_state = D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE;
            up_off = 512u;
        }

        EnterCriticalSection(&s->lock);
        for (UINT32 k = 0; k < dirty_count; ++k) {
            UINT32 id = specs[k].tex_id;
            const PbeSpriteTexCpu *t;
            const uint8_t *src_pix;
            UINT32 mw, mh;
            D3D12_RESOURCE_STATES pre_tex_state;
            if (id >= s->tex_count) continue;
            t = &s->textures[id];
            if (!t->gpu_dirty) continue;
            if (t->live != specs[k].live ||
                t->gen != specs[k].gen ||
                t->width != specs[k].width ||
                t->height != specs[k].height ||
                t->mip_levels != specs[k].mip_levels) {
                /* Modificata durante la finestra senza lock: resta dirty per il frame successivo. */
                continue;
            }
            if (!t->live || !t->pixels || !d->sprite_gpu_tex[id] || !specs[k].had_pixels) {
                s->textures[id].gpu_dirty = 0u;
                continue;
            }
            pre_tex_state = d->sprite_gpu_tex_state[id];
            if (pre_tex_state != D3D12_RESOURCE_STATE_COPY_DEST) {
                Transition(list, d->sprite_gpu_tex[id], pre_tex_state,
                           D3D12_RESOURCE_STATE_COPY_DEST);
                d->sprite_gpu_tex_state[id] = D3D12_RESOURCE_STATE_COPY_DEST;
            }
            src_pix = t->pixels;
            mw = t->width; mh = t->height;
            for (UINT32 m = 0; m < t->mip_levels; ++m) {
                UINT32 row_bytes = mw * 4u;
                UINT32 row_pitch = (row_bytes + 255u) & ~255u;
                D3D12_TEXTURE_COPY_LOCATION dst, src;
                up_off = (up_off + 511u) & ~UINT64_C(511);
                for (UINT32 y = 0; y < mh; ++y) {
                    memcpy(f->sprite_tex_mapped + up_off + (UINT64)y * row_pitch,
                           src_pix + (size_t)y * row_bytes, row_bytes);
                }
                memset(&dst, 0, sizeof(dst));
                memset(&src, 0, sizeof(src));
                dst.pResource = d->sprite_gpu_tex[id];
                dst.Type = D3D12_TEXTURE_COPY_TYPE_SUBRESOURCE_INDEX;
                dst.SubresourceIndex = m;
                src.pResource = f->sprite_tex_upload;
                src.Type = D3D12_TEXTURE_COPY_TYPE_PLACED_FOOTPRINT;
                src.PlacedFootprint.Offset = up_off;
                src.PlacedFootprint.Footprint.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
                src.PlacedFootprint.Footprint.Width = mw;
                src.PlacedFootprint.Footprint.Height = mh;
                src.PlacedFootprint.Footprint.Depth = 1;
                src.PlacedFootprint.Footprint.RowPitch = row_pitch;
                ID3D12GraphicsCommandList_CopyTextureRegion(list, &dst, 0, 0, 0, &src, NULL);
                up_off += (UINT64)row_pitch * mh;
                src_pix += (size_t)row_bytes * mh;
                mw = mw > 1u ? mw >> 1 : 1u;
                mh = mh > 1u ? mh >> 1 : 1u;
            }
            Transition(list, d->sprite_gpu_tex[id], D3D12_RESOURCE_STATE_COPY_DEST,
                       D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE);
            d->sprite_gpu_tex_state[id] = D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE;
            d->sprite_uploaded_ids[d->sprite_uploaded_count] = id;
            d->sprite_uploaded_gens[d->sprite_uploaded_count] = t->gen;
            d->sprite_uploaded_old_states[d->sprite_uploaded_count] = pre_tex_state;
            ++d->sprite_uploaded_count;
        }
        if (d->sprite_uploaded_count == 0u) {
            int still_dirty = 0;
            for (UINT32 i = 0u; i < s->tex_count; ++i) {
                if (s->textures[i].gpu_dirty) { still_dirty = 1; break; }
            }
            s->tex_dirty = still_dirty;
        }
        LeaveCriticalSection(&s->lock);
    }

done:
    if (specs != stack_specs) free(specs);
    return hr;
}

static HRESULT SpritePrepare(DX *d, FrameResources *f, UINT32 *sprite_draw,
                             int *direct_upload, int *identity_out)
{
    PbeSpriteScene *s = d->sp;
    ID3D12GraphicsCommandList *list = f->list;
    HRESULT hr;
    UINT64 order_off;
    int render_identity;
    D3D12_RESOURCE_STATES target_state;
    *sprite_draw = 0u;
    *direct_upload = 0;
    *identity_out = 1;

    EnterCriticalSection(&s->lock);
    if (!s->used && !s->tex_count) {
        d->sprite_normal_maps_active = 0;
        LeaveCriticalSection(&s->lock);
        return S_OK;
    }
    LeaveCriticalSection(&s->lock);

    hr = EnsureSpritePipelines(d);
    if (FAILED(hr)) return hr;
    hr = SpritePrepareTextures(d, f);
    if (FAILED(hr)) return hr;

    for (;;) {
        UINT32 need_inst, need_ord;
        int buf_resized = 0, ext_resized = 0, want_ext = 0;
        EnterCriticalSection(&s->lock);
        if (s->generation != d->sp_gen) {
            d->sp_gen = s->generation;
            s->instance_full_dirty = 1;
            s->order_full_dirty = 1;
            d->sprite_default_synced = 0;
            d->sprite_order_gpu_synced = UINT32_MAX;
            if (s->extrude_count) s->extrude_dirty = 1;
        }
        PbeSpriteCompact(s);
        want_ext = (s->extrude_count != 0u && s->used != 0u);
        if ((want_ext || d->y_sort_enabled || d->cam_parallax_count != 0u ||
             s->blend_nonzero_count != 0u || s->clip_nonzero_count != 0u ||
             (d->z_order_active && s->z_nonzero_count != 0u)) &&
            s->render_order_identity) {
            s->render_order_identity = 0;
            s->order_full_dirty = 1;
        }
        need_inst = s->used;
        need_ord = s->render_order_identity ? 0u : s->render_count;
        LeaveCriticalSection(&s->lock);

        hr = EnsureSpriteBuffers(d, need_inst, need_ord, &buf_resized);
        if (SUCCEEDED(hr) && want_ext)
            hr = EnsureSpriteExtrudeGpu(d, f, need_inst, &ext_resized);
        if (FAILED(hr)) {
            EnterCriticalSection(&s->lock);
            s->instance_full_dirty = 1;
            s->order_full_dirty = 1;
            if (want_ext) s->extrude_dirty = 1;
            LeaveCriticalSection(&s->lock);
            return hr;
        }
        EnterCriticalSection(&s->lock);
        if (buf_resized) {
            s->instance_full_dirty = d->gpu_sprite_capacity != 0u;
            s->order_full_dirty = !s->render_order_identity && d->gpu_sprite_order_capacity != 0u;
        }
        if (ext_resized) s->extrude_dirty = 1;
        PbeSpriteCompact(s);
        want_ext = (s->extrude_count != 0u && s->used != 0u);
        if ((want_ext || d->y_sort_enabled || d->cam_parallax_count != 0u ||
             (d->z_order_active && s->z_nonzero_count != 0u)) &&
            s->render_order_identity) {
            s->render_order_identity = 0;
            s->order_full_dirty = 1;
        }
        if (s->used <= d->gpu_sprite_capacity &&
            (s->render_order_identity || s->render_count <= d->gpu_sprite_order_capacity) &&
            (!want_ext || (d->sprite_extrude_buffer && d->sprite_extrude_pipeline &&
                           d->gpu_sprite_extrude_capacity >= s->used &&
                           f->sprite_extrude_upload &&
                           f->sprite_extrude_upload_capacity >= s->used)))
            break;
        LeaveCriticalSection(&s->lock);
    }

    d->rollback_sprite_state = d->sprite_state;
    d->rollback_sprite_order_state = d->sprite_order_state;
    d->rollback_sprite_extrude_state = d->sprite_extrude_state;
    d->rollback_sprite_default_synced = d->sprite_default_synced;
    d->rollback_sprite_order_gpu_synced = d->sprite_order_gpu_synced;
    d->rollback_sprite_valid = 1;
    d->sprite_extrude_active = (s->extrude_count != 0u && d->sprite_extrude_pipeline && d->sprite_extrude_buffer) ? 1 : 0;

    render_identity = s->render_order_identity;
    *identity_out = render_identity;
    order_off = (((UINT64)d->gpu_sprite_capacity * PBE_SPRITE_RECORD_BYTES) + 255u) &
                ~UINT64_C(255);
    if (s->borrow_active) s->instance_full_dirty = 1;
    if (render_identity && s->used &&
        (s->instance_full_dirty ||
         (s->count && (uint64_t)s->dirty_count * 3u > s->count))) {
        *direct_upload = 1;
    } else if (s->used && !d->sprite_default_synced) {
        s->instance_full_dirty = 1;
    }

    target_state = render_identity
        ? D3D12_RESOURCE_STATE_VERTEX_AND_CONSTANT_BUFFER
        : D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;

    if (*direct_upload) {
        PackSpriteRangeVisible(s, s->used, f->sprite_mapped);
        if (s->dirty_words && s->dirty_bits)
            memset(s->dirty_bits, 0, (size_t)s->dirty_words * sizeof(uint64_t));
        if (s->dirty_summary_words && s->dirty_summary)
            memset(s->dirty_summary, 0, (size_t)s->dirty_summary_words * sizeof(uint64_t));
        s->dirty_count = 0u;
        s->instance_full_dirty = 0;
        d->sprite_default_synced = 0;
    } else if (d->sprite_buffer && (s->instance_full_dirty || s->dirty_count)) {
        uint8_t *map = f->sprite_mapped;
        if (d->sprite_state != D3D12_RESOURCE_STATE_COPY_DEST) {
            Transition(list, d->sprite_buffer, d->sprite_state, D3D12_RESOURCE_STATE_COPY_DEST);
            d->sprite_state = D3D12_RESOURCE_STATE_COPY_DEST;
        }
        if (s->instance_full_dirty ||
            (s->count && (uint64_t)s->dirty_count * 3u > s->count)) {
            if (render_identity) {
                PackSpriteRangeVisible(s, s->used, map);
            } else {
                for (UINT32 slot = 0; slot < s->used; ++slot)
                    PackSpriteSlot(s, slot, map + (size_t)slot * PBE_SPRITE_RECORD_BYTES);
            }
            RecordSpriteInstCopy(list, d, f, 0u, s->used);
            if (s->dirty_words && s->dirty_bits)
                memset(s->dirty_bits, 0, (size_t)s->dirty_words * sizeof(uint64_t));
            if (s->dirty_summary_words && s->dirty_summary)
                memset(s->dirty_summary, 0, (size_t)s->dirty_summary_words * sizeof(uint64_t));
            s->dirty_count = 0u;
            s->instance_full_dirty = 0;
        } else {
            UINT32 run_start = INVALID_SLOT, run_end = 0u;
            for (UINT32 si = 0; si < s->dirty_summary_words; ++si) {
                uint64_t sum = s->dirty_summary[si];
                while (sum) {
                    UINT32 word = si * 64u + CTZ64(sum);
                    uint64_t bits;
                    sum &= sum - 1u;
                    if (word >= s->dirty_words) continue;
                    bits = s->dirty_bits[word];
                    while (bits) {
                        UINT32 slot = word * 64u + CTZ64(bits);
                        bits &= bits - 1u;
                        if (slot >= s->used) continue;
                        if (run_start == INVALID_SLOT) {
                            run_start = slot; run_end = slot + 1u;
                            PackSpriteSlot(s, slot, map + (size_t)slot * PBE_SPRITE_RECORD_BYTES);
                        } else if (slot <= run_end + 2u) {
                            while (run_end < slot) {
                                PackSpriteSlot(s, run_end, map + (size_t)run_end * PBE_SPRITE_RECORD_BYTES);
                                ++run_end;
                            }
                            PackSpriteSlot(s, slot, map + (size_t)slot * PBE_SPRITE_RECORD_BYTES);
                            run_end = slot + 1u;
                        } else {
                            RecordSpriteInstCopy(list, d, f, run_start, run_end);
                            run_start = slot; run_end = slot + 1u;
                            PackSpriteSlot(s, slot, map + (size_t)slot * PBE_SPRITE_RECORD_BYTES);
                        }
                    }
                    s->dirty_bits[word] = 0;
                }
                s->dirty_summary[si] = 0;
            }
            if (run_start != INVALID_SLOT)
                RecordSpriteInstCopy(list, d, f, run_start, run_end);
            s->dirty_count = 0u;
        }
        d->sprite_default_synced = 1;
        Transition(list, d->sprite_buffer, D3D12_RESOURCE_STATE_COPY_DEST, target_state);
        d->sprite_state = target_state;
    } else if (d->sprite_buffer && d->sprite_state != target_state) {
        Transition(list, d->sprite_buffer, d->sprite_state, target_state);
        d->sprite_state = target_state;
    }

    const UINT32 *sprite_order_src = s->render_order;
    if (!render_identity && d->y_sort_enabled && s->render_count) {
        if (s->render_count > d->ysort_sprite_cap) {
            UINT32 ncap = NextPowerOfTwo(s->render_count);
            if (!ncap) ncap = s->render_count;
            UINT32 *no = (UINT32 *)realloc(d->ysort_sprite_order, (size_t)ncap * sizeof(UINT32));
            PbeYSortEntry *ne = (PbeYSortEntry *)realloc(
                d->ysort_sprite_entries, (size_t)ncap * sizeof(PbeYSortEntry));
            if (no) d->ysort_sprite_order = no;
            if (ne) d->ysort_sprite_entries = ne;
            if (!no || !ne) {
                LeaveCriticalSection(&s->lock);
                return E_OUTOFMEMORY;
            }
            d->ysort_sprite_cap = ncap;
        }
        for (UINT32 i = 0u; i < s->render_count; ++i) {
            UINT32 slot = s->render_order[i];
            d->ysort_sprite_entries[i].slot = slot;
            d->ysort_sprite_entries[i].order = i;
            if (slot == INVALID_SLOT) {
                d->ysort_sprite_entries[i].z = 0;
                d->ysort_sprite_entries[i].sort_y = 0.0f;
            } else {
                d->ysort_sprite_entries[i].z = s->z_index[slot];
                d->ysort_sprite_entries[i].sort_y =
                    (s->flags[slot] & PBE_SPRITE_HUD_BIT) ? 0.0f
                    : (s->y[slot] + s->h[slot]);
            }
        }
        if (s->render_count > 1u)
            qsort(d->ysort_sprite_entries, s->render_count,
                  sizeof(PbeYSortEntry), YSortEntryCmp);
        for (UINT32 i = 0u; i < s->render_count; ++i)
            d->ysort_sprite_order[i] = d->ysort_sprite_entries[i].slot;
        sprite_order_src = d->ysort_sprite_order;
    }

    if (!render_identity && d->sprite_order_buffer && !s->render_count) {
        d->sprite_order_gpu_synced = 0u;
        s->order_full_dirty = 0;
    } else if (!render_identity && d->sprite_order_buffer && s->render_count &&
        (d->y_sort_enabled || s->order_full_dirty ||
         s->render_count != d->sprite_order_gpu_synced)) {
        if (d->sprite_order_state != D3D12_RESOURCE_STATE_COPY_DEST) {
            Transition(list, d->sprite_order_buffer, d->sprite_order_state,
                       D3D12_RESOURCE_STATE_COPY_DEST);
            d->sprite_order_state = D3D12_RESOURCE_STATE_COPY_DEST;
        }
        memcpy(f->sprite_mapped + order_off, sprite_order_src,
               (size_t)s->render_count * sizeof(UINT32));
        ID3D12GraphicsCommandList_CopyBufferRegion(list, d->sprite_order_buffer, 0,
                                                   f->sprite_upload, order_off,
                                                   (UINT64)s->render_count * sizeof(UINT32));
        d->sprite_order_gpu_synced = s->render_count;
        s->order_full_dirty = 0;
        Transition(list, d->sprite_order_buffer, D3D12_RESOURCE_STATE_COPY_DEST,
                   D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE);
        d->sprite_order_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
    }
    if (d->sprite_extrude_active && s->extrude && s->used &&
        f->sprite_extrude_mapped && f->sprite_extrude_upload) {
        if (s->extrude_dirty) {
            UINT32 copy_cnt = s->used;
            if (copy_cnt > s->extrude_capacity) copy_cnt = s->extrude_capacity;
            if (copy_cnt > d->gpu_sprite_extrude_capacity) copy_cnt = d->gpu_sprite_extrude_capacity;
            if (d->sprite_extrude_state != D3D12_RESOURCE_STATE_COPY_DEST) {
                Transition(list, d->sprite_extrude_buffer, d->sprite_extrude_state,
                           D3D12_RESOURCE_STATE_COPY_DEST);
                d->sprite_extrude_state = D3D12_RESOURCE_STATE_COPY_DEST;
            }
            if (copy_cnt) {
                memcpy(f->sprite_extrude_mapped, s->extrude,
                       (size_t)copy_cnt * sizeof(PbeExtrude));
                ID3D12GraphicsCommandList_CopyBufferRegion(
                    list, d->sprite_extrude_buffer, 0, f->sprite_extrude_upload, 0,
                    (UINT64)copy_cnt * sizeof(PbeExtrude));
            }
            Transition(list, d->sprite_extrude_buffer, D3D12_RESOURCE_STATE_COPY_DEST,
                       D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE);
            d->sprite_extrude_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
            s->extrude_dirty = 0;
        } else if (d->sprite_extrude_state != D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE) {
            Transition(list, d->sprite_extrude_buffer, d->sprite_extrude_state,
                       D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE);
            d->sprite_extrude_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
        }
    }

    /* Tier 1 fallback: raggruppa run contigui con la stessa texture. */
    d->sprite_run_count = 0u;
    if (!d->sprite_bindless && s->render_count) {
        UINT32 count = s->render_count;
        for (UINT32 i = 0; i < count; ) {
            UINT32 slot = render_identity ? i : sprite_order_src[i];
            if (slot == INVALID_SLOT) { ++i; continue; }
            UINT32 tid = s->tex_id[slot];
            UINT32 normal_tid = s->normal_tex_id[slot];
            UINT32 j = i + 1u;
            while (j < count) {
                UINT32 nslot = render_identity ? j : sprite_order_src[j];
                if (nslot == INVALID_SLOT || s->tex_id[nslot] != tid ||
                    s->normal_tex_id[nslot] != normal_tid) break;
                ++j;
            }
            if (d->sprite_run_count == d->sprite_run_cap) {
                UINT32 ncap = d->sprite_run_cap ? d->sprite_run_cap * 2u : 64u;
                SpriteDrawRun *nr = (SpriteDrawRun *)realloc(
                    d->sprite_runs, (size_t)ncap * sizeof(SpriteDrawRun));
                if (!nr) { LeaveCriticalSection(&s->lock); return E_OUTOFMEMORY; }
                d->sprite_runs = nr;
                d->sprite_run_cap = ncap;
            }
            d->sprite_runs[d->sprite_run_count].tex_id = tid;
            d->sprite_runs[d->sprite_run_count].normal_tex_id = normal_tid;
            d->sprite_runs[d->sprite_run_count].start = i;
            d->sprite_runs[d->sprite_run_count].count = j - i;
            ++d->sprite_run_count;
            i = j;
        }
    }

    if (d->z_order_active) {
        if (s->z_nonzero_count == 0u && s->blend_nonzero_count == 0u &&
            s->clip_nonzero_count == 0u && !d->y_sort_enabled) {
            if (!ZDrawPushEx(d, 0, 0.0f, PBE_Z_SPRITE, 0u, s->render_count, 0u, 0u, 0u)) {
                LeaveCriticalSection(&s->lock);
                return E_OUTOFMEMORY;
            }
        } else {
            for (UINT32 i = 0; i < s->render_count; ++i) {
                UINT32 slot = render_identity ? i : sprite_order_src[i];
                float sy;
                if (slot == INVALID_SLOT) continue;
                sy = (s->flags[slot] & PBE_SPRITE_HUD_BIT) ? 0.0f
                    : (s->y[slot] + s->h[slot]);
                if (!ZDrawPushEx(d, s->z_index[slot], sy, PBE_Z_SPRITE,
                                 i, 1u, i,
                                 SceneSlotBlend(s->blend_mode, s->blend_capacity, slot),
                                 SceneSlotClip(s->clip_id, s->clip_capacity, slot))) {
                    LeaveCriticalSection(&s->lock);
                    return E_OUTOFMEMORY;
                }
            }
        }
    }
    *sprite_draw = s->render_count;
    d->sprite_normal_maps_active = 0;
    for (UINT32 i = 0; i < s->render_count; ++i) {
        UINT32 slot = render_identity ? i : sprite_order_src[i];
        if (slot != INVALID_SLOT && s->normal_tex_id[slot] != PBE_SPRITE_NORMAL_NONE) {
            d->sprite_normal_maps_active = 1;
            break;
        }
    }
    s->render_pending = 0;
    LeaveCriticalSection(&s->lock);
    return S_OK;
}

static UINT32 SpriteRunLowerBound(const SpriteDrawRun *runs, UINT32 run_count,
                                  UINT32 draw_start)
{
    UINT32 lo = 0u, hi = run_count;
    while (lo < hi) {
        UINT32 mid = lo + (hi - lo) / 2u;
        if (runs[mid].start + runs[mid].count <= draw_start)
            lo = mid + 1u;
        else
            hi = mid;
    }
    return lo;
}

static void RecordSpriteDraw(DX *d, FrameResources *f, UINT32 draw_start, UINT32 sprite_draw,
                             int direct_upload, int render_identity,
                             int32_t z, const float *cam_gpu,
                             uint8_t blend_mode, uint16_t clip_id,
                             PbeCmdStateCache *cache)
{
    ID3D12GraphicsCommandList *list = f->list;
    D3D12_GPU_DESCRIPTOR_HANDLE heap_base;
    const float *cam = cam_gpu ? cam_gpu : d->cam_gpu;
    int is_layer = (cam != d->cam_gpu);
    int heap_changed, cam_changed;
    if (!sprite_draw || !d->sprite_pipelines_ready || !d->sprite_srv_heap) return;

    heap_base = ID3D12DescriptorHeap_GetGPUDescriptorHandleForHeapStart(d->sprite_srv_heap);
    heap_changed = (!cache || cache->srv_heap != d->sprite_srv_heap);
    cam_changed = (!cache || cache->has_layer_cam != is_layer || (is_layer && cache->last_z != z));
    if (heap_changed) {
        ID3D12GraphicsCommandList_SetDescriptorHeaps(list, 1, &d->sprite_srv_heap);
        if (cache) cache->srv_heap = d->sprite_srv_heap;
    }
    if (!cache || !cache->viewport_set) {
        ID3D12GraphicsCommandList_RSSetViewports(list, 1, &d->viewport);
        if (cache) { cache->viewport_set = 1; cache->clip_id = UINT16_MAX; }
    }
    ApplyClipScissor(d, list, clip_id, cache);

    if (render_identity && !d->sprite_extrude_active && d->sprite_fast_pipeline) {
        CmdSetTopology(list, cache, D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
        ID3D12Resource *src = direct_upload ? f->sprite_upload : d->sprite_buffer;
        ID3D12PipelineState *pso;
        D3D12_VERTEX_BUFFER_VIEW vb;
        int root_changed;
        if (!src) return;
        pso = PickBlendPso(d->sprite_fast_pipeline, d->sprite_fast_pipeline_mrt,
                           d->sprite_fast_pipeline_blend, d->sprite_fast_pipeline_blend_mrt,
                           blend_mode, d->lighting_enabled);
        vb.BufferLocation = ID3D12Resource_GetGPUVirtualAddress(src);
        vb.SizeInBytes = (UINT)((UINT64)d->gpu_sprite_capacity * PBE_SPRITE_RECORD_BYTES);
        vb.StrideInBytes = PBE_SPRITE_RECORD_BYTES;
        root_changed = (!cache || cache->root_sig != d->sprite_fast_root);
        if (root_changed || cam_changed) {
            float fc[8] = {
                d->viewport_size[0], d->viewport_size[1],
                cam[4], cam[5],
                cam[0], cam[1], cam[2], cam[3]
            };
            if (root_changed)
                ID3D12GraphicsCommandList_SetGraphicsRootSignature(list, d->sprite_fast_root);
            ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 8, fc, 0);
            if (cache) cache->root_sig = d->sprite_fast_root;
        }
        if (root_changed || !cache || cache->last_kind != PBE_Z_SPRITE) {
            ID3D12GraphicsCommandList_IASetVertexBuffers(list, 0, 1, &vb);
        }
        if (cache) {
            cache->last_kind = PBE_Z_SPRITE;
            cache->last_z = z;
            cache->has_layer_cam = is_layer;
        }
        CmdSetPso(list, cache, pso);
        if (d->sprite_bindless) {
            if (root_changed || heap_changed)
                ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 1, heap_base);
            ID3D12GraphicsCommandList_DrawInstanced(list, 4u, sprite_draw, 0u, draw_start);
        } else {
            UINT32 draw_end = draw_start + sprite_draw;
            UINT32 last_idx = UINT32_MAX, last_normal_idx = UINT32_MAX;
            UINT32 r = SpriteRunLowerBound(d->sprite_runs, d->sprite_run_count, draw_start);
            for (; r < d->sprite_run_count; ++r) {
                const SpriteDrawRun *run = &d->sprite_runs[r];
                if (run->start >= draw_end) break;
                UINT32 lo = run->start > draw_start ? run->start : draw_start;
                UINT32 run_end = run->start + run->count;
                UINT32 hi = run_end < draw_end ? run_end : draw_end;
                UINT32 idx;
                if (hi <= lo) continue;
                idx = run->tex_id < d->sprite_srv_capacity ? run->tex_id : 0u;
                if (idx != last_idx) {
                    D3D12_GPU_DESCRIPTOR_HANDLE h;
                    h.ptr = heap_base.ptr + (UINT64)idx * d->sprite_srv_stride;
                    ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 1, h);
                    last_idx = idx;
                }
                UINT32 nidx = run->normal_tex_id < d->sprite_srv_capacity
                    ? run->normal_tex_id : 0u;
                if (nidx != last_normal_idx) {
                    D3D12_GPU_DESCRIPTOR_HANDLE nh;
                    nh.ptr = heap_base.ptr + (UINT64)nidx * d->sprite_srv_stride;
                    ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 2, nh);
                    last_normal_idx = nidx;
                }
                ID3D12GraphicsCommandList_DrawInstanced(list, 4u, hi - lo, 0u, lo);
            }
        }
    } else if (d->sprite_buffer && d->sprite_order_buffer && d->sprite_pipeline) {
        int extruded = (d->sprite_extrude_active && d->sprite_extrude_root &&
                        d->sprite_extrude_pipeline && d->sprite_extrude_buffer);
        CmdSetTopology(list, cache, extruded ? D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST
                                             : D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
        float c[10] = {
            d->viewport_size[0], d->viewport_size[1], 0.0f, 0.0f,
            cam[0], cam[1], cam[2], cam[3],
            cam[4], cam[5]
        };
        ID3D12RootSignature *rs = extruded ? d->sprite_extrude_root : d->sprite_root;
        ID3D12PipelineState *pso = extruded
            ? (d->lighting_enabled ? d->sprite_extrude_pipeline_mrt : d->sprite_extrude_pipeline)
            : PickBlendPso(d->sprite_pipeline, d->sprite_pipeline_mrt,
                           d->sprite_pipeline_blend, d->sprite_pipeline_blend_mrt,
                           blend_mode, d->lighting_enabled);
        int root_changed = (!cache || cache->root_sig != rs);
        if (root_changed) {
            ID3D12GraphicsCommandList_SetGraphicsRootSignature(list, rs);
            ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                list, 1, ID3D12Resource_GetGPUVirtualAddress(d->sprite_buffer));
            ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                list, 2, ID3D12Resource_GetGPUVirtualAddress(d->sprite_order_buffer));
            if (extruded) {
                ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                    list, 4, ID3D12Resource_GetGPUVirtualAddress(d->sprite_extrude_buffer));
            }
            if (cache) cache->root_sig = rs;
        }
        if (cache) {
            cache->last_kind = PBE_Z_SPRITE;
            cache->last_z = z;
            cache->has_layer_cam = is_layer;
        }
        CmdSetPso(list, cache, pso);
        if (d->sprite_bindless) {
            if (root_changed || cam_changed) {
                memcpy(&c[2], &draw_start, sizeof(UINT32));
                ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 10, c, 0);
            } else {
                ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstant(list, 0, draw_start, 2u);
            }
            if (root_changed || heap_changed)
                ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 3, heap_base);
            ID3D12GraphicsCommandList_DrawInstanced(list, extruded ? 144u : 4u, sprite_draw, 0u, 0u);
        } else {
            UINT32 draw_end = draw_start + sprite_draw;
            UINT32 last_idx = UINT32_MAX, last_normal_idx = UINT32_MAX;
            UINT32 r = SpriteRunLowerBound(d->sprite_runs, d->sprite_run_count, draw_start);
            if (root_changed || cam_changed)
                ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 10, c, 0);
            for (; r < d->sprite_run_count; ++r) {
                const SpriteDrawRun *run = &d->sprite_runs[r];
                if (run->start >= draw_end) break;
                UINT32 lo = run->start > draw_start ? run->start : draw_start;
                UINT32 run_end = run->start + run->count;
                UINT32 hi = run_end < draw_end ? run_end : draw_end;
                UINT32 idx;
                if (hi <= lo) continue;
                idx = run->tex_id < d->sprite_srv_capacity ? run->tex_id : 0u;
                ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstant(list, 0, lo, 2u);
                if (idx != last_idx) {
                    D3D12_GPU_DESCRIPTOR_HANDLE h;
                    h.ptr = heap_base.ptr + (UINT64)idx * d->sprite_srv_stride;
                    ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 3, h);
                    last_idx = idx;
                }
                UINT32 nidx = run->normal_tex_id < d->sprite_srv_capacity
                    ? run->normal_tex_id : 0u;
                if (nidx != last_normal_idx) {
                    D3D12_GPU_DESCRIPTOR_HANDLE nh;
                    nh.ptr = heap_base.ptr + (UINT64)nidx * d->sprite_srv_stride;
                    ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list,
                        extruded ? 5u : 4u, nh);
                    last_normal_idx = nidx;
                }
                ID3D12GraphicsCommandList_DrawInstanced(list, extruded ? 144u : 4u, hi - lo, 0u, 0u);
            }
        }
        if (extruded && !cache)
            ID3D12GraphicsCommandList_IASetPrimitiveTopology(list, D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
    }
}

static HRESULT ResizeSwapchain(DX *d)
{
    RECT rc;
    HRESULT hr;
    if (!GetClientRect(d->win, &rc)) return HRESULT_FROM_WIN32(GetLastError());
    if (rc.right <= 0 || rc.bottom <= 0) {
        d->minimized = 1;
        return S_FALSE;
    }
    d->minimized = 0;
    if ((UINT)rc.right == d->width && (UINT)rc.bottom == d->height) return S_FALSE;
    if (!WaitAll(d)) {
        HRESULT wait_error = GetLastHRESULT(d);
        return FAILED(wait_error) ? wait_error : E_FAIL;
    }
    if (d->procedural_palette_buf) {
        if (d->procedural_palette_mapped)
            ID3D12Resource_Unmap(d->procedural_palette_buf, 0, NULL);
        ID3D12Resource_Release(d->procedural_palette_buf);
        d->procedural_palette_buf = NULL;
    }
    d->procedural_palette_mapped = NULL;
    d->procedural_palette_gpu_cap = 0u;
    free(d->procedural_palette);
    d->procedural_palette = NULL;
    d->procedural_palette_cap = 0u;
    d->procedural_palette_count = 0u;
    ReleaseBackbuffers(d);
    /* Dopo WaitAll: i target luce dipendono dalle dimensioni, ricreati lazy. */
    ReleaseBloomTargets(d);
    ReleaseLightTargets(d);
    hr = IDXGISwapChain3_ResizeBuffers(d->swapchain, 0, (UINT)rc.right,
                                       (UINT)rc.bottom, DXGI_FORMAT_UNKNOWN, d->swap_flags);
    if (FAILED(hr)) {
        HRESULT restore_hr = CreateBackbufferViews(d);
        if (FAILED(restore_hr)) ReleaseBackbuffers(d);
        return hr;
    }
    hr = CreateBackbufferViews(d);
    if (FAILED(hr)) {
        if (d->procedural_palette_buf) {
        if (d->procedural_palette_mapped)
            ID3D12Resource_Unmap(d->procedural_palette_buf, 0, NULL);
        ID3D12Resource_Release(d->procedural_palette_buf);
        d->procedural_palette_buf = NULL;
    }
    d->procedural_palette_mapped = NULL;
    d->procedural_palette_gpu_cap = 0u;
    free(d->procedural_palette);
    d->procedural_palette = NULL;
    d->procedural_palette_cap = 0u;
    d->procedural_palette_count = 0u;
    ReleaseBackbuffers(d);
        return hr;
    }
    d->width = (UINT)rc.right;
    d->height = (UINT)rc.bottom;
    SetDimensions(d);
    return S_OK;
}

static void WakeLoop(DX *d)
{
    if (!d || InterlockedCompareExchange(&d->loop_running, 0, 0) == 0) return;
    if (InterlockedExchange(&d->wake_pending, 1) == 0) {
        if (!PostMessageW(d->win, RENDER_MESSAGE, 0, 0)) {
            InterlockedExchange(&d->wake_pending, 0);
            SetLastHRESULT(d, HRESULT_FROM_WIN32(GetLastError()));
        }
    }
}

static int IsDeviceLostHRESULT(HRESULT hr)
{
    return hr == DXGI_ERROR_DEVICE_REMOVED ||
           hr == DXGI_ERROR_DEVICE_RESET ||
           hr == DXGI_ERROR_DEVICE_HUNG ||
           hr == DXGI_ERROR_DRIVER_INTERNAL_ERROR;
}

static HRESULT EnsureShotBuffer(DX *d, UINT w, UINT h)
{
    UINT pitch;
    UINT64 need;
    HRESULT hr;
    if (!w || !h) return E_INVALIDARG;
    if ((UINT64)w * 4u > (UINT64)UINT32_MAX - 255u) return E_OUTOFMEMORY;
    pitch = (w * 4u + 255u) & ~255u;
    need = (UINT64)pitch * h;
    if (!d->shot_buffer || d->shot_bytes < need) {
        if (d->shot_buffer) {
            if (!WaitAll(d)) {
                HRESULT wait_hr = GetLastHRESULT(d);
                return FAILED(wait_hr) ? wait_hr : E_FAIL;
            }
            ID3D12Resource_Release(d->shot_buffer);
            d->shot_buffer = NULL;
            d->shot_bytes = 0u;
        }
        hr = CreateBufferResource(d, need, D3D12_HEAP_TYPE_READBACK,
                                  D3D12_RESOURCE_STATE_COPY_DEST, &d->shot_buffer);
        if (FAILED(hr)) return hr;
        d->shot_bytes = need;
    }
    d->shot_pitch = pitch;
    return S_OK;
}

static void RollbackRenderFrame(DX *d, ID3D12GraphicsCommandList *list,
                                D3D12_RESOURCE_STATES old_instance_state,
                                D3D12_RESOURCE_STATES old_order_state,
                                int old_instance_default_synced,
                                UINT32 old_order_gpu_synced,
                                int old_border_style_dirty)
{
    if (list) (void)ID3D12GraphicsCommandList_Close(list);
    d->instance_state = old_instance_state;
    d->order_state = old_order_state;
    if (d->extrude_buffer) d->extrude_state = d->rollback_extrude_state;
    d->instance_default_synced = old_instance_default_synced;
    d->order_gpu_synced = old_order_gpu_synced;
    EnterCriticalSection(&d->sc->lock);
    d->sc->instance_full_dirty = d->instance_buffer != NULL;
    d->sc->order_full_dirty = d->order_buffer != NULL;
    if (d->sc->extrude_count) d->sc->extrude_dirty = 1;
    d->sc->border_style_dirty |= old_border_style_dirty;
    d->sc->render_pending = 1;
    LeaveCriticalSection(&d->sc->lock);

    if (d->sp) {
        if (d->rollback_sprite_dummy_valid && d->sprite_dummy_tex)
            d->sprite_dummy_state = d->rollback_sprite_dummy_state;
        for (UINT32 k = 0u; k < d->sprite_uploaded_count; ++k) {
            UINT32 id = d->sprite_uploaded_ids[k];
            if (id < d->sprite_gpu_tex_cap && d->sprite_gpu_tex && d->sprite_gpu_tex[id])
                d->sprite_gpu_tex_state[id] = d->sprite_uploaded_old_states[k];
        }
        d->sprite_uploaded_count = 0u;
        if (d->rollback_sprite_valid) {
            d->sprite_state = d->rollback_sprite_state;
            d->sprite_order_state = d->rollback_sprite_order_state;
            d->sprite_extrude_state = d->rollback_sprite_extrude_state;
            d->sprite_default_synced = d->rollback_sprite_default_synced;
            d->sprite_order_gpu_synced = d->rollback_sprite_order_gpu_synced;
        }
        EnterCriticalSection(&d->sp->lock);
        d->sp->instance_full_dirty = d->sprite_buffer != NULL;
        d->sp->order_full_dirty = d->sprite_order_buffer != NULL;
        if (d->sp->extrude_count) d->sp->extrude_dirty = 1;
        d->sp->render_pending = 1;
        LeaveCriticalSection(&d->sp->lock);
    }

    if (d->ln) {
        if (d->rollback_line_valid)
            d->line_vertex_state = d->rollback_line_vertex_state;
        EnterCriticalSection(&d->ln->lock);
        d->ln->vertex_full_dirty = d->line_vertex_buffer != NULL;
        d->ln->render_pending = 1;
        LeaveCriticalSection(&d->ln->lock);
    }

    if (d->tx) {
        if (d->rollback_text_valid) {
            d->text_state = d->rollback_text_state;
            d->glyph_state = d->rollback_glyph_state;
            d->atlas_state = d->rollback_atlas_state;
            d->text_extrude_state = d->rollback_text_extrude_state;
            d->text_effect_state = d->rollback_text_effect_state;
        }
        EnterCriticalSection(&d->tx->lock);
        d->tx->record_full_dirty = d->text_buffer != NULL;
        d->tx->glyph_full_dirty = d->glyph_buffer != NULL;
        d->tx->atlas_full_dirty = d->atlas_tex != NULL;
        if (d->tx->extrude_count) d->tx->extrude_dirty = 1;
        if (d->tx->effect_count) d->tx->effect_dirty = 1;
        LeaveCriticalSection(&d->tx->lock);
    }

    d->rollback_sprite_dummy_valid = 0;
    d->rollback_sprite_valid = 0;
    d->rollback_line_valid = 0;
    d->rollback_text_valid = 0;
}

static const char HLSL_PARTICLE[] =
HLSL_MATERIAL_FIELDS
"struct P { float4 rect; uint rgba; float cr; uint flags; };\n"
"StructuredBuffer<P> PT : register(t0);\n"
"cbuffer C : register(b0) { float2 s; uint base_instance; uint pad; float4 camXY; float2 camT; };\n"
"struct V { MATERIAL_FIELD float4 p : SV_Position; float4 c : COLOR; };\n"
"V VSParticle(uint v : SV_VertexID, uint i : SV_InstanceID)\n"
"{\n"
"    P q = PT[base_instance + i]; V o;\n"
"    MATERIAL_SET(o, (q.flags & 0x10000u) ? 1.0 : 0.0)\n"
"    float2 u = float2(v & 1, v >> 1);\n"
"    float2 p = q.rect.xy + u * q.rect.zw;\n"
"    if ((q.flags & 0x20000u) == 0u) p = p.x * camXY.xy + p.y * camXY.zw + camT;\n"
"    o.p = float4(p / s * float2(2, -2) + float2(-1, 1), 0, 1);\n"
"    o.c = float4((q.rgba & 0xFFu) / 255.0, ((q.rgba >> 8) & 0xFFu) / 255.0,\n"
"                 ((q.rgba >> 16) & 0xFFu) / 255.0, ((q.rgba >> 24) & 0xFFu) / 255.0);\n"
"    return o;\n"
"}\n"
"float4 PSParticleColor(V i) { return i.c; }\n"
HLSL_MATERIAL_PIXEL("PSParticle");

static HRESULT CreateParticlePipeline(DX *d, int mrt_only)
{
    HRESULT hr = S_OK;
    ID3DBlob *sig = NULL, *err = NULL, *vs = NULL, *ps = NULL;
    D3D12_ROOT_PARAMETER params[2];
    D3D12_ROOT_SIGNATURE_DESC rs_desc;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso;
    if (!mrt_only) {
        memset(params, 0, sizeof(params));
        params[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        params[0].Constants.Num32BitValues = 10;
        params[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[1].Descriptor.ShaderRegister = 0;
        params[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        memset(&rs_desc, 0, sizeof(rs_desc));
        rs_desc.NumParameters = 2;
        rs_desc.pParameters = params;
        hr = D3D12SerializeRootSignature(&rs_desc, D3D_ROOT_SIGNATURE_VERSION_1, &sig, &err);
        if (FAILED(hr)) goto done;
        if (err) { ID3D10Blob_Release(err); err = NULL; }
        hr = ID3D12Device_CreateRootSignature(d->device, 0,
            ID3D10Blob_GetBufferPointer(sig), ID3D10Blob_GetBufferSize(sig),
            &IID_ID3D12RootSignature, (void **)&d->particle_root);
        if (FAILED(hr)) goto done;
        hr = PbeD3DCompile(HLSL_PARTICLE, sizeof(HLSL_PARTICLE) - 1u, NULL, NULL, NULL,
                        "VSParticle", "vs_5_0", D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &vs, &err);
        if (FAILED(hr)) goto done;
        if (err) { ID3D10Blob_Release(err); err = NULL; }
        hr = PbeD3DCompile(HLSL_PARTICLE, sizeof(HLSL_PARTICLE) - 1u, NULL, NULL, NULL,
                        "PSParticle", "ps_5_0", D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &ps, &err);
        if (FAILED(hr)) goto done;
        if (err) { ID3D10Blob_Release(err); err = NULL; }
    } else if (!d->particle_root) {
        return E_UNEXPECTED;
    }
    RectPsoCommon(&pso, d->particle_root);
    if (!mrt_only) {
        pso.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
        pso.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
        pso.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
        pso.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    }
    hr = CreateScenePso(d, &pso, HLSL_PARTICLE, sizeof(HLSL_PARTICLE) - 1u,
                        "VSParticle", "PSParticle", "vs_5_0", "ps_5_0",
                        &d->particle_pipeline, &d->particle_pipeline_mrt, mrt_only);
    if (SUCCEEDED(hr))
        hr = CreateSceneBlendPsos(d, &pso, 0, HLSL_PARTICLE, sizeof(HLSL_PARTICLE) - 1u,
                                  "VSParticle", "PSParticle", "vs_5_0", "ps_5_0",
                                  d->particle_pipeline_blend, d->particle_pipeline_blend_mrt, mrt_only);
done:
    if (sig) ID3D10Blob_Release(sig);
    if (err) ID3D10Blob_Release(err);
    if (vs) ID3D10Blob_Release(vs);
    if (ps) ID3D10Blob_Release(ps);
    return hr;
}

static void ReleaseParticleGpu(DX *d)
{
    for (UINT32 i = 0u; i < FRAME_COUNT; ++i) {
        FrameResources *f = &d->frames[i];
        if (f->particle_upload) {
            if (f->particle_mapped) ID3D12Resource_Unmap(f->particle_upload, 0, NULL);
            ID3D12Resource_Release(f->particle_upload);
            f->particle_upload = NULL; f->particle_mapped = NULL;
            f->particle_upload_capacity = 0u;
        }
    }
    free(d->particle_z); d->particle_z = NULL;
    free(d->particle_blend); d->particle_blend = NULL;
    free(d->particle_clip); d->particle_clip = NULL;
    d->particle_draw_count = d->particle_scratch_cap = 0u;
    ReleaseBlendPsos(d->particle_pipeline_blend, d->particle_pipeline_blend_mrt);
    if (d->particle_pipeline) { ID3D12PipelineState_Release(d->particle_pipeline); d->particle_pipeline = NULL; }
    if (d->particle_pipeline_mrt) { ID3D12PipelineState_Release(d->particle_pipeline_mrt); d->particle_pipeline_mrt = NULL; }
    if (d->particle_root) { ID3D12RootSignature_Release(d->particle_root); d->particle_root = NULL; }
}

static HRESULT ParticlePrepare(DX *d, FrameResources *f)
{
    UINT32 total = ParticleCount();
    UINT32 written = 0u;
    HRESULT hr;
    d->particle_draw_count = 0u;
    if (!total) return S_OK;
    if (!d->particle_pipeline) {
        hr = CreateParticlePipeline(d, 0);
        if (FAILED(hr)) return hr;
    } else if (d->lighting_enabled && !d->particle_pipeline_mrt) {
        hr = CreateParticlePipeline(d, 1);
        if (FAILED(hr)) return hr;
    }
    for (;;) {
        UINT32 cap = NextPowerOfTwo(total);
        if (!cap) cap = total;
        if (cap > f->particle_upload_capacity || !f->particle_upload) {
            ID3D12Resource *nu = NULL;
            uint8_t *nm = NULL;
            D3D12_RANGE nr = {0, 0};
            hr = CreateBufferResource(d, (UINT64)cap * sizeof(PbeParticleGpuQuad),
                                      D3D12_HEAP_TYPE_UPLOAD,
                                      D3D12_RESOURCE_STATE_GENERIC_READ, &nu);
            if (FAILED(hr)) return hr;
            hr = ID3D12Resource_Map(nu, 0, &nr, (void **)&nm);
            if (FAILED(hr)) { ID3D12Resource_Release(nu); return hr; }
            if (f->particle_upload) {
                if (f->particle_mapped) ID3D12Resource_Unmap(f->particle_upload, 0, NULL);
                ID3D12Resource_Release(f->particle_upload);
            }
            f->particle_upload = nu;
            f->particle_mapped = nm;
            f->particle_upload_capacity = cap;
        }
        if (cap > d->particle_scratch_cap) {
            int32_t *nz = (int32_t *)realloc(d->particle_z, (size_t)cap * sizeof(int32_t));
            uint8_t *nb = (uint8_t *)realloc(d->particle_blend, (size_t)cap * sizeof(uint8_t));
            uint16_t *nc = (uint16_t *)realloc(d->particle_clip, (size_t)cap * sizeof(uint16_t));
            if (nz) d->particle_z = nz;
            if (nb) d->particle_blend = nb;
            if (nc) d->particle_clip = nc;
            if (!nz || !nb || !nc) return E_OUTOFMEMORY;
            d->particle_scratch_cap = cap;
        }
        written = PbeParticleBuildGpuQuads((PbeParticleGpuQuad *)f->particle_mapped,
                                           f->particle_upload_capacity,
                                           d->particle_z, d->particle_blend, d->particle_clip,
                                           &total);
        if (total <= f->particle_upload_capacity && total <= d->particle_scratch_cap)
            break;
    }
    d->particle_draw_count = written;
    if (d->z_order_active) {
        for (UINT32 i = 0u; i < written; ++i) {
            if (!ZDrawPushEx(d, d->particle_z[i], 0.0f, PBE_Z_PARTICLE,
                             i, 1u, i, d->particle_blend[i], d->particle_clip[i]))
                return E_OUTOFMEMORY;
        }
    }
    return S_OK;
}

static void RecordParticleDraw(DX *d, FrameResources *f, UINT32 start, UINT32 count,
                               int32_t z, const float *cam_gpu,
                               uint8_t blend_mode, uint16_t clip_id,
                               PbeCmdStateCache *cache)
{
    uint32_t k[10] = {0};
    const float *cam = cam_gpu ? cam_gpu : d->cam_gpu;
    int is_layer = (cam != d->cam_gpu);
    ID3D12GraphicsCommandList *list = f->list;
    ID3D12PipelineState *pso;
    int root_changed, cam_changed;
    if (!count || !f->particle_upload || !d->particle_pipeline || !d->particle_root) return;
    pso = PickBlendPso(d->particle_pipeline, d->particle_pipeline_mrt,
                       d->particle_pipeline_blend, d->particle_pipeline_blend_mrt,
                       blend_mode, d->lighting_enabled);
    if (!cache || !cache->viewport_set) {
        ID3D12GraphicsCommandList_RSSetViewports(list, 1, &d->viewport);
        if (cache) { cache->viewport_set = 1; cache->clip_id = UINT16_MAX; }
    }
    ApplyClipScissor(d, list, clip_id, cache);
    CmdSetTopology(list, cache, D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
    root_changed = (!cache || cache->root_sig != d->particle_root);
    cam_changed = (!cache || cache->has_layer_cam != is_layer || (is_layer && cache->last_z != z));
    if (root_changed || cam_changed) {
        memcpy(&k[0], &d->viewport_size[0], sizeof(float));
        memcpy(&k[1], &d->viewport_size[1], sizeof(float));
        k[2] = start; k[3] = 0u;
        memcpy(&k[4], &cam[0], 6u * sizeof(float));
        if (root_changed)
            ID3D12GraphicsCommandList_SetGraphicsRootSignature(list, d->particle_root);
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 10, k, 0);
        if (root_changed) {
            ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                list, 1, ID3D12Resource_GetGPUVirtualAddress(f->particle_upload));
            if (cache) cache->root_sig = d->particle_root;
        }
    } else {
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstant(list, 0, start, 2u);
    }
    if (cache) {
        cache->last_kind = PBE_Z_PARTICLE;
        cache->last_z = z;
        cache->has_layer_cam = is_layer;
    }
    CmdSetPso(list, cache, pso);
    ID3D12GraphicsCommandList_DrawInstanced(list, 4u, count, 0u, 0u);
}

static HRESULT TilemapPrepare(DX *d, FrameResources *f)
{
    int tm_count = PbeSpriteTilemapCount();
    float vl, vt, vr, vb;
    uint32_t needed = 0u;
    HRESULT hr;
    d->tilemap_draw_count = 0u;
    if (!tm_count || !d->sp) return S_OK;
    hr = EnsureSpritePipelines(d);
    if (FAILED(hr)) return hr;
    hr = SpritePrepareTextures(d, f);
    if (FAILED(hr)) return hr;
    if (d->camera_active) {
        vl = d->cam_world_bounds[0];
        vt = d->cam_world_bounds[1];
        vr = d->cam_world_bounds[2];
        vb = d->cam_world_bounds[3];
    } else {
        vl = 0.0f; vt = 0.0f;
        vr = d->viewport_size[0]; vb = d->viewport_size[1];
    }
    for (;;) {
        EnterCriticalSection(&d->sp->lock);
        (void)PbeSpriteBuildVisibleTilemaps(vl, vt, vr, vb, &needed,
                                            (PbeSpriteGpu *)f->tilemap_mapped,
                                            f->tilemap_upload_capacity,
                                            d->tilemap_z, d->tilemap_blend, d->tilemap_clip);
        LeaveCriticalSection(&d->sp->lock);
        if (!needed) return S_OK;
        if (needed <= f->tilemap_upload_capacity && needed <= d->tilemap_scratch_cap &&
            f->tilemap_upload && f->tilemap_mapped)
            break;
        {
            UINT32 cap = NextPowerOfTwo(needed);
            if (!cap) cap = needed;
            if (cap > f->tilemap_upload_capacity || !f->tilemap_upload) {
                ID3D12Resource *nu = NULL;
                uint8_t *nm = NULL;
                D3D12_RANGE nr = {0, 0};
                hr = CreateBufferResource(d, (UINT64)cap * PBE_SPRITE_RECORD_BYTES,
                                          D3D12_HEAP_TYPE_UPLOAD,
                                          D3D12_RESOURCE_STATE_GENERIC_READ, &nu);
                if (FAILED(hr)) return hr;
                hr = ID3D12Resource_Map(nu, 0, &nr, (void **)&nm);
                if (FAILED(hr)) { ID3D12Resource_Release(nu); return hr; }
                if (f->tilemap_upload) {
                    if (f->tilemap_mapped) ID3D12Resource_Unmap(f->tilemap_upload, 0, NULL);
                    ID3D12Resource_Release(f->tilemap_upload);
                }
                f->tilemap_upload = nu;
                f->tilemap_mapped = nm;
                f->tilemap_upload_capacity = cap;
            }
            if (cap > d->tilemap_scratch_cap) {
                int32_t *nz = (int32_t *)realloc(d->tilemap_z, (size_t)cap * sizeof(int32_t));
                uint8_t *nb = (uint8_t *)realloc(d->tilemap_blend, (size_t)cap * sizeof(uint8_t));
                uint16_t *nc = (uint16_t *)realloc(d->tilemap_clip, (size_t)cap * sizeof(uint16_t));
                if (nz) d->tilemap_z = nz;
                if (nb) d->tilemap_blend = nb;
                if (nc) d->tilemap_clip = nc;
                if (!nz || !nb || !nc) return E_OUTOFMEMORY;
                d->tilemap_scratch_cap = cap;
            }
        }
    }
    d->tilemap_draw_count = needed;
    if (d->z_order_active) {
        for (UINT32 i = 0u; i < needed; ++i) {
            if (!ZDrawPushEx(d, d->tilemap_z[i], 0.0f, PBE_Z_TILEMAP,
                             i, 1u, i, d->tilemap_blend[i], d->tilemap_clip[i]))
                return E_OUTOFMEMORY;
        }
    }
    return S_OK;
}

static void RecordTilemapDraw(DX *d, FrameResources *f, UINT32 start, UINT32 count,
                              int32_t z, const float *cam_gpu,
                              uint8_t blend_mode, uint16_t clip_id,
                              PbeCmdStateCache *cache)
{
    ID3D12GraphicsCommandList *list = f->list;
    D3D12_GPU_DESCRIPTOR_HANDLE heap_base;
    D3D12_VERTEX_BUFFER_VIEW vb;
    ID3D12PipelineState *pso;
    const float *cam = cam_gpu ? cam_gpu : d->cam_gpu;
    int is_layer = (cam != d->cam_gpu);
    int heap_changed, root_changed, cam_changed;
    if (!count || !f->tilemap_upload || !d->sprite_fast_pipeline ||
        !d->sprite_fast_root || !d->sprite_srv_heap) return;
    heap_base = ID3D12DescriptorHeap_GetGPUDescriptorHandleForHeapStart(d->sprite_srv_heap);
    heap_changed = (!cache || cache->srv_heap != d->sprite_srv_heap);
    root_changed = (!cache || cache->root_sig != d->sprite_fast_root);
    cam_changed = (!cache || cache->has_layer_cam != is_layer || (is_layer && cache->last_z != z));
    if (heap_changed) {
        ID3D12GraphicsCommandList_SetDescriptorHeaps(list, 1, &d->sprite_srv_heap);
        if (cache) cache->srv_heap = d->sprite_srv_heap;
    }
    if (!cache || !cache->viewport_set) {
        ID3D12GraphicsCommandList_RSSetViewports(list, 1, &d->viewport);
        if (cache) { cache->viewport_set = 1; cache->clip_id = UINT16_MAX; }
    }
    ApplyClipScissor(d, list, clip_id, cache);
    CmdSetTopology(list, cache, D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
    pso = PickBlendPso(d->sprite_fast_pipeline, d->sprite_fast_pipeline_mrt,
                       d->sprite_fast_pipeline_blend, d->sprite_fast_pipeline_blend_mrt,
                       blend_mode, d->lighting_enabled);
    if (root_changed || cam_changed) {
        float fc[8] = {
            d->viewport_size[0], d->viewport_size[1],
            cam[4], cam[5],
            cam[0], cam[1], cam[2], cam[3]
        };
        if (root_changed)
            ID3D12GraphicsCommandList_SetGraphicsRootSignature(list, d->sprite_fast_root);
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 8, fc, 0);
        if (cache) cache->root_sig = d->sprite_fast_root;
    }
    vb.BufferLocation = ID3D12Resource_GetGPUVirtualAddress(f->tilemap_upload);
    vb.SizeInBytes = (UINT)((UINT64)f->tilemap_upload_capacity * PBE_SPRITE_RECORD_BYTES);
    vb.StrideInBytes = PBE_SPRITE_RECORD_BYTES;
    ID3D12GraphicsCommandList_IASetVertexBuffers(list, 0, 1, &vb);
    if (cache) {
        cache->last_kind = PBE_Z_TILEMAP;
        cache->last_z = z;
        cache->has_layer_cam = is_layer;
    }
    CmdSetPso(list, cache, pso);
    if (d->sprite_bindless) {
        ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 1, heap_base);
        ID3D12GraphicsCommandList_DrawInstanced(list, 4u, count, 0u, start);
    } else {
        const PbeSpriteGpu *arr = (const PbeSpriteGpu *)f->tilemap_mapped;
        UINT32 end = start + count;
        UINT32 last_idx = UINT32_MAX;
        D3D12_GPU_DESCRIPTOR_HANDLE nh = heap_base;
        ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 2, nh);
        for (UINT32 i = start; i < end; ) {
            UINT32 tid = arr[i].tex_flags & 0x00FFFFFFu;
            UINT32 j = i + 1u;
            while (j < end && (arr[j].tex_flags & 0x00FFFFFFu) == tid) ++j;
            UINT32 idx = tid < d->sprite_srv_capacity ? tid : 0u;
            if (idx != last_idx) {
                D3D12_GPU_DESCRIPTOR_HANDLE h;
                h.ptr = heap_base.ptr + (UINT64)idx * d->sprite_srv_stride;
                ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 1, h);
                last_idx = idx;
            }
            ID3D12GraphicsCommandList_DrawInstanced(list, 4u, j - i, 0u, i);
            i = j;
        }
    }
}

static int Render(DX *d, int force)
{
    HRESULT hr;
    UINT32 backbuffer_index;
    FrameResources *frame;
    D3D12_CPU_DESCRIPTOR_HANDLE rtv;
    D3D12_RESOURCE_BARRIER barriers[4];
    UINT barrier_count = 0;
    UINT64 order_offset;
    UINT render_count;
    int render_identity;
    int rounded_active = 0;
    int border_active = 0;
    int direct_instance_upload = 0;
    float clear[4];
    float rect_constants[14] = {0};
    UINT rect_constant_count = 10u;
    int palette_mode = 0;
    D3D12_RESOURCE_STATES old_instance_state;
    D3D12_RESOURCE_STATES old_order_state;
    D3D12_RESOURCE_STATES old_extrude_state = d->extrude_state;
    int rect_extrude_now = 0;
    int extrude_resized = 0;
    int old_instance_default_synced;
    UINT32 old_order_gpu_synced;
    int old_border_style_dirty;
    D3D12_RESOURCE_STATES instance_target_state;
    int gpu_resized = 0;
    UINT32 text_glyphs = 0;
    UINT32 sprite_draw = 0;
    int sprite_direct_upload = 0;
    int sprite_identity = 1;
    UINT64 profile_stage_start = 0u;
    UINT64 profile_scene_start = 0u;
    UINT64 profile_prepare_start = 0u;
    UINT64 profile_text_start = 0u;
    UINT64 profile_record_start = 0u;

    d->rollback_sprite_dummy_valid = 0;
    d->rollback_sprite_valid = 0;
    d->rollback_line_valid = 0;
    d->rollback_text_valid = 0;
    d->sprite_uploaded_count = 0u;

    if (d->world_step_done) {
        d->world_step_done = 0;
    } else {
        int world_result = PbeWorldMotionStep();
        int media_result = PbeMediaMotionStep();
        int particle_result = PbeParticleMotionStep();
        if (world_result < 0 || media_result < 0 || particle_result < 0) {
            SetLastHRESULT(d, E_FAIL);
            return 0;
        }
    }
    CameraStepFrame(d);

    /* Collisioni Text, Sprite/GIF e Line: anche gli spostamenti diretti (Move,
       Size, batch, dati) vengono risolti prima di preparare il frame. */
    PbeTextColliderStep();
    PbeSpriteColliderStep();
    PbeLineColliderStep();

    d->z_draw_count = 0u;
    memset(d->z_type_count, 0, sizeof(d->z_type_count));
    EnterCriticalSection(&d->sc->lock);
    d->z_order_active = (d->sc->z_nonzero_count != 0u || d->sc->blend_nonzero_count != 0u ||
                         d->sc->clip_nonzero_count != 0u);
    LeaveCriticalSection(&d->sc->lock);
    EnterCriticalSection(&d->sp->lock);
    d->z_order_active |= (d->sp->z_nonzero_count != 0u || d->sp->blend_nonzero_count != 0u ||
                          d->sp->clip_nonzero_count != 0u);
    LeaveCriticalSection(&d->sp->lock);
    EnterCriticalSection(&d->ln->lock);
    d->z_order_active |= (d->ln->z_nonzero_count != 0u || d->ln->blend_nonzero_count != 0u ||
                          d->ln->clip_nonzero_count != 0u);
    LeaveCriticalSection(&d->ln->lock);
    EnterCriticalSection(&d->tx->lock);
    d->z_order_active |= (d->tx->z_nonzero_count != 0u || d->tx->blend_nonzero_count != 0u ||
                          d->tx->clip_nonzero_count != 0u);
    LeaveCriticalSection(&d->tx->lock);
    d->z_order_active |= (d->y_sort_enabled || d->cam_parallax_count != 0u ||
                          ParticleCount() != 0u || PbeSpriteTilemapCount() != 0);

    if (d->profile_enabled) {
        d->profile_wait_ns = 0u;
        d->profile_pack_ns = 0u;
        d->profile_scene_ns = 0u;
        d->profile_present_ns = 0u;
        d->profile_prepare_ns = 0u;
        d->profile_text_ns = 0u;
        d->profile_record_ns = 0u;
        d->profile_submit_ns = 0u;
        d->profile_signal_ns = 0u;
    }

    if (!force && !CameraHasMotion(d)) {
        EnterCriticalSection(&d->sc->lock);
        int pending = d->sc->render_pending;
        LeaveCriticalSection(&d->sc->lock);
        if (!pending) return 1;
    }

    hr = ResizeSwapchain(d);
    if (FAILED(hr)) {
        if (InterlockedCompareExchange(&d->quit_requested, 0, 0) == 0)
            SetLastHRESULT(d, hr);
        return 0;
    }
    if (d->minimized) return 1;
    if (d->shot_request == 1) {
        hr = EnsureShotBuffer(d, d->width, d->height);
        if (FAILED(hr)) {
            SetLastHRESULT(d, hr);
            return 0;
        }
    }

    /* Lo stato luci si legge solo dopo l'ultima preparazione che puo' elaborare
       messaggi (WaitFence/WaitAll): vedi il blocco prima della registrazione. */
    int lighting = 0;
    int composite = 0;
    UINT32 light_draw = 0;
    UINT32 shadow_count = 0;
    UINT32 reflection_draw = 0;

    frame = &d->frames[d->frame_index];
    /* AcquireRectUpload ha gia' atteso il fence di questo preciso slot.
       Non ripetere lo stesso controllo nel Draw MAX. */
    if (d->upload_acquired &&
        (d->upload_frame_index != d->frame_index ||
         d->upload_capacity != d->gpu_instance_capacity)) {
        d->upload_acquired = 0;
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    backbuffer_index = IDXGISwapChain3_GetCurrentBackBufferIndex(d->swapchain);
    if (backbuffer_index >= BACKBUFFER_COUNT) {
        SetLastHRESULT(d, E_FAIL);
        return 0;
    }
    /* Una sola verifica sul massimo fence richiesto da upload e backbuffer.
       Nel percorso MAX l'upload fence e' gia' stato atteso da AcquireRectUpload:
       si attende ancora solo se il backbuffer richiede un valore superiore. */
    {
        const UINT64 upload_fence = frame->fence_value;
        const UINT64 backbuffer_fence = d->backbuffer_fence[backbuffer_index];
        const UINT64 required_fence = upload_fence > backbuffer_fence
            ? upload_fence : backbuffer_fence;
        if (d->profile_enabled) profile_stage_start = ProfileCounter();
        if ((!d->upload_acquired || backbuffer_fence > upload_fence) &&
            !WaitFence(d, required_fence)) return 0;
        if (d->profile_enabled)
            d->profile_wait_ns = ProfileTicksToNs(d, ProfileCounter() - profile_stage_start);
    }
    FlushRetiredResources(d, 0);
    if (d->profile_enabled) profile_scene_start = ProfileCounter();

    /* La preparazione CPU della scena resta protetta, ma il WaitAll e le
       allocazioni D3D12 avvengono fuori dalla sezione critica. */
    for (;;) {
        UINT32 required_instances;
        UINT32 required_order;

        EnterCriticalSection(&d->sc->lock);
        if (d->sc->generation != d->sc_gen) {
            d->sc_gen = d->sc->generation;
            d->sc->instance_full_dirty = 1;
            d->sc->order_full_dirty = 1;
            d->instance_default_synced = 0;
            d->order_gpu_synced = UINT32_MAX;
            if (d->sc->border_count || d->sc->material_used || d->sc->rotation_count)
                d->sc->border_style_dirty = 1;
            if (d->sc->extrude_count) d->sc->extrude_dirty = 1;
        }
        if (!force && !d->sc->render_pending) {
            LeaveCriticalSection(&d->sc->lock);
            return 1;
        }
        if (!d->procedural_draw_active) PbeSceneCompact(d->sc);
        rect_extrude_now = (!d->procedural_draw_active && d->sc->extrude_count != 0u);
        if (!d->procedural_draw_active && d->sc->render_order_identity &&
            (rect_extrude_now || d->y_sort_enabled || d->cam_parallax_count != 0u ||
             d->sc->blend_nonzero_count != 0u || d->sc->clip_nonzero_count != 0u ||
             (d->z_order_active && d->sc->z_nonzero_count != 0u))) {
            d->sc->render_order_identity = 0;
            d->sc->order_full_dirty = 1;
        }
        required_instances = d->procedural_draw_active ? 0u : d->sc->used;
        /* Il piano palette occupa la coda del terzo stream (4 byte per slot).
           Riserva capacita' anche quando la palette ha piu' colori dei Rect. */
        if (!d->procedural_draw_active && d->sc->palette_active &&
            d->sc->palette_count > required_instances)
            required_instances = d->sc->palette_count;
        required_order = (d->procedural_draw_active || d->sc->render_order_identity)
            ? 0u : d->sc->render_count;
        if (d->upload_acquired &&
            (d->upload_frame_index != d->frame_index ||
             d->upload_capacity != d->gpu_instance_capacity ||
             d->upload_count != required_instances || required_order != 0u ||
             !d->sc->render_order_identity)) {
            d->upload_acquired = 0;
            LeaveCriticalSection(&d->sc->lock);
            SetLastHRESULT(d, E_INVALIDARG);
            return 0;
        }
        LeaveCriticalSection(&d->sc->lock);

        hr = EnsureGpuCapacity(d, required_instances, required_order, &gpu_resized);
        if (SUCCEEDED(hr) && rect_extrude_now) {
            int er = 0;
            hr = EnsureRectExtrudeGpuResources(d, required_instances, frame, &er);
            if (er) extrude_resized = 1;
        }
        if (FAILED(hr)) {
            SetLastHRESULT(d, hr);
            EnterCriticalSection(&d->sc->lock);
            d->sc->render_pending = 1;
            LeaveCriticalSection(&d->sc->lock);
            return 0;
        }

        EnterCriticalSection(&d->sc->lock);
        if (gpu_resized) {
            d->sc->instance_full_dirty = d->gpu_instance_capacity != 0;
            d->sc->order_full_dirty = !d->sc->render_order_identity && d->gpu_order_capacity != 0;
            if (d->sc->border_count || d->sc->material_used ||
                d->sc->rotation_count) d->sc->border_style_dirty = 1;
            gpu_resized = 0;
        }
        if (!d->procedural_draw_active) PbeSceneCompact(d->sc);
        rect_extrude_now = (!d->procedural_draw_active && d->sc->extrude_count != 0u);
        if (!d->procedural_draw_active && d->sc->render_order_identity &&
            (rect_extrude_now || d->y_sort_enabled || d->cam_parallax_count != 0u ||
             d->sc->blend_nonzero_count != 0u || d->sc->clip_nonzero_count != 0u ||
             (d->z_order_active && d->sc->z_nonzero_count != 0u))) {
            d->sc->render_order_identity = 0;
            d->sc->order_full_dirty = 1;
        }
        required_instances = d->procedural_draw_active ? 0u : d->sc->used;
        if (!d->procedural_draw_active && d->sc->palette_active &&
            d->sc->palette_count > required_instances)
            required_instances = d->sc->palette_count;
        required_order = (d->procedural_draw_active || d->sc->render_order_identity)
            ? 0u : d->sc->render_count;
        if (d->upload_acquired &&
            (d->upload_frame_index != d->frame_index ||
             d->upload_capacity != d->gpu_instance_capacity ||
             d->upload_count != required_instances || required_order != 0u ||
             !d->sc->render_order_identity)) {
            d->upload_acquired = 0;
            LeaveCriticalSection(&d->sc->lock);
            SetLastHRESULT(d, E_INVALIDARG);
            return 0;
        }
        if (d->procedural_draw_active ||
            (required_instances <= d->gpu_instance_capacity &&
             (d->sc->render_order_identity ||
              required_order <= d->gpu_order_capacity) &&
             (!rect_extrude_now ||
              (d->extrude_pipeline && d->extrude_buffer &&
               d->gpu_extrude_capacity >= required_instances &&
               frame->extrude_upload &&
               frame->extrude_upload_capacity >= required_instances)))) {
            rounded_active = d->sc->rounded_count != 0u;
            border_active = d->sc->border_count != 0u || d->sc->rotation_count != 0u ||
                rect_extrude_now ||
                ((d->lighting_enabled || d->camera_active || d->cam_parallax_count != 0u) &&
                 d->sc->material_used);
            break;
        }
        LeaveCriticalSection(&d->sc->lock);
        force = 1;
    }

    /* Il layout XY_RGBA8 non memorizza w/h per istanza. Verifica le dimensioni
       solo quando size_version cambia, mai nel frame caldo. Se tutti i Rect
       mantengono la dimensione uniforme, aggiorna la versione senza scansioni
       nei frame successivi; altrimenti rifiuta il frame anziche' deformare
       silenziosamente la scena. */
    if (!d->procedural_draw_active &&
        (d->rect_format == PBE_RECT_GPU_XY_RGBA8 ||
         d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA) && d->sc->count &&
        (!d->uniform_size_valid ||
         d->uniform_size_version != d->sc->size_version)) {
        int uniform_ok = 1;
        for (UINT32 i = 0; i < d->sc->used; ++i) {
            if (d->sc->scene.order_pos[i] == EMPTY_SLOT ||
                d->sc->scene.internal[i]) continue;
            if (d->sc->scene.w[i] != d->uniform_rect_size[0] ||
                d->sc->scene.h[i] != d->uniform_rect_size[1]) {
                uniform_ok = 0;
                break;
            }
        }
        if (!uniform_ok) {
            d->sc->render_pending = 1;
            LeaveCriticalSection(&d->sc->lock);
            SetLastHRESULT(d, E_INVALIDARG);
            return 0;
        }
        d->uniform_size_version = d->sc->size_version;
        d->uniform_size_valid = 1;
    }

    if (d->profile_enabled)
        d->profile_scene_ns = ProfileTicksToNs(d, ProfileCounter() - profile_scene_start);

    if (d->profile_enabled) profile_prepare_start = ProfileCounter();
    hr = ID3D12CommandAllocator_Reset(frame->allocator);
    if (FAILED(hr)) {
        SetLastHRESULT(d, hr);
        d->sc->render_pending = 1;
        LeaveCriticalSection(&d->sc->lock);
        return 0;
    }
    hr = ID3D12GraphicsCommandList_Reset(frame->list, frame->allocator, d->pipeline);
    if (FAILED(hr)) {
        SetLastHRESULT(d, hr);
        d->sc->render_pending = 1;
        LeaveCriticalSection(&d->sc->lock);
        return 0;
    }

    old_instance_state = d->instance_state;
    old_order_state = d->order_state;
    old_instance_default_synced = d->instance_default_synced;
    old_order_gpu_synced = d->order_gpu_synced;
    old_border_style_dirty = d->sc->border_style_dirty;
    render_identity = d->procedural_draw_active ? 1 : d->sc->render_order_identity;
    palette_mode = !d->procedural_draw_active && d->sc->palette_active && render_identity &&
                   d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA;
    const UINT32 *rect_order_src = d->sc->render_order;
    if (!d->procedural_draw_active) {
    {
        int planar_layout = d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA && render_identity;
        if (!d->instance_layout_valid || d->instance_layout_planar != planar_layout) {
            d->sc->instance_full_dirty = 1;
            d->instance_layout_planar = planar_layout;
            d->instance_layout_valid = 1;
        }
        /* Il layout planar non supporta patch sparse: una variazione singola
           ricostruisce il blocco contiguo, mantenendo semplice il percorso GPU. */
        if (planar_layout && d->sc->dirty_count)
            d->sc->instance_full_dirty = 1;
    }
    rect_constants[0] = d->viewport_size[0];
    rect_constants[1] = d->viewport_size[1];
    if (palette_mode) {
        UINT32 palette_count = d->sc->palette_count;
        rect_constants[2] = d->uniform_rect_size[0];
        rect_constants[3] = d->uniform_rect_size[1];
        memcpy(&rect_constants[4], &palette_count, sizeof(palette_count));
        rect_constants[5] = border_active ? 1.0f : 0.0f;
        rect_constants[6] = d->cam_gpu[4];
        rect_constants[7] = d->cam_gpu[5];
        memcpy(&rect_constants[8], &d->cam_gpu[0], 4u * sizeof(float));
        rect_constant_count = 12u;
    } else {
        const int xy_layout = d->rect_format == PBE_RECT_GPU_XY_RGBA8 ||
                              d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA;
        if (xy_layout) {
            rect_constants[2] = d->uniform_rect_size[0];
            rect_constants[3] = d->uniform_rect_size[1];
            rect_constants[4] = border_active ? 1.0f : 0.0f;
            rect_constants[5] = 0.0f;
            rect_constants[6] = d->cam_gpu[4];
            rect_constants[7] = d->cam_gpu[5];
            rect_constants[8] = d->cam_gpu[0];
            rect_constants[9] = d->cam_gpu[1];
            rect_constants[10] = d->cam_gpu[2];
            rect_constants[11] = d->cam_gpu[3];
            rect_constant_count = 12u;
        } else {
            rect_constants[2] = border_active ? 1.0f : 0.0f;
            rect_constants[3] = 0.0f;
            memcpy(&rect_constants[4], &d->cam_gpu[0], 6u * sizeof(float));
            rect_constant_count = 10u;
        }
    }
    order_offset = (((UINT64)d->gpu_instance_capacity *
                     (d->rect_bytes + sizeof(float) +
                      sizeof(PbeRectBorderStyle))) + 255u) &
                   ~UINT64_C(255);

    /* Quando il frame sostituisce tutta la scena contigua, usa direttamente
       l'upload heap gia' mappato come vertex buffer. Si evita la copia GPU
       staging -> DEFAULT e si scrive solo il buffer del frame corrente.
       Se al frame successivo non arrivano nuovi dati, sincronizziamo una volta
       il buffer DEFAULT prima di riutilizzarlo (ad esempio dopo hide/show). */
    if (palette_mode || d->sc->borrow_active) d->sc->instance_full_dirty = 1;
    if (render_identity && d->sc->used && d->sc->instance_full_dirty &&
        !d->sc->border_style_dirty) {
        direct_instance_upload = 1;
    } else if (d->sc->used && !d->instance_default_synced) {
        d->sc->instance_full_dirty = 1;
    }

    instance_target_state = render_identity
        ? (D3D12_RESOURCE_STATE_VERTEX_AND_CONSTANT_BUFFER |
           D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE)
        : D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;

    if (direct_instance_upload) {
        if (d->profile_enabled) profile_stage_start = ProfileCounter();
        UploadInstanceData(d, frame, 1);
        if (d->profile_enabled)
            d->profile_pack_ns = ProfileTicksToNs(d, ProfileCounter() - profile_stage_start);
        d->instance_default_synced = 0;
        if (d->instance_buffer &&
            !(d->instance_state & D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE)) {
            D3D12_RESOURCE_BARRIER *b = &barriers[barrier_count++];
            memset(b, 0, sizeof(*b));
            b->Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
            b->Transition.pResource = d->instance_buffer;
            b->Transition.Subresource = D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;
            b->Transition.StateBefore = d->instance_state;
            b->Transition.StateAfter = instance_target_state;
            d->instance_state = instance_target_state;
        }
    } else if (d->instance_buffer && (d->sc->instance_full_dirty ||
               d->sc->dirty_count || d->sc->border_style_dirty)) {
        if (d->instance_state != D3D12_RESOURCE_STATE_COPY_DEST) {
            D3D12_RESOURCE_BARRIER *b = &barriers[barrier_count++];
            memset(b, 0, sizeof(*b));
            b->Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
            b->Transition.pResource = d->instance_buffer;
            b->Transition.Subresource = D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;
            b->Transition.StateBefore = d->instance_state;
            b->Transition.StateAfter = D3D12_RESOURCE_STATE_COPY_DEST;
            d->instance_state = D3D12_RESOURCE_STATE_COPY_DEST;
        }
        if (barrier_count)
            ID3D12GraphicsCommandList_ResourceBarrier(frame->list, barrier_count, barriers);
        barrier_count = 0;
        UploadInstanceData(d, frame, 0);
        d->instance_default_synced = 1;
        D3D12_RESOURCE_BARRIER *b = &barriers[barrier_count++];
        memset(b, 0, sizeof(*b));
        b->Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
        b->Transition.pResource = d->instance_buffer;
        b->Transition.Subresource = D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;
        b->Transition.StateBefore = D3D12_RESOURCE_STATE_COPY_DEST;
        b->Transition.StateAfter = instance_target_state;
        d->instance_state = instance_target_state;
    } else if (d->instance_buffer && d->instance_state != instance_target_state) {
        /* Hide/show puo' cambiare fra IA e SRV senza modificare i dati Rect. */
        D3D12_RESOURCE_BARRIER *b = &barriers[barrier_count++];
        memset(b, 0, sizeof(*b));
        b->Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
        b->Transition.pResource = d->instance_buffer;
        b->Transition.Subresource = D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;
        b->Transition.StateBefore = d->instance_state;
        b->Transition.StateAfter = instance_target_state;
        d->instance_state = instance_target_state;
    }

    old_extrude_state = d->extrude_state;
    d->rollback_extrude_state = old_extrude_state;
    d->extrude_draw_active = rect_extrude_now && d->extrude_pipeline && d->extrude_buffer;
    if (d->y_sort_enabled && !d->procedural_draw_active && d->sc->render_count) {
        UINT32 rc_n = d->sc->render_count;
        if (rc_n > d->ysort_rect_cap) {
            UINT32 ncap = NextPowerOfTwo(rc_n);
            if (!ncap) ncap = rc_n;
            UINT32 *no = (UINT32 *)realloc(d->ysort_rect_order, (size_t)ncap * sizeof(UINT32));
            PbeYSortEntry *ne = (PbeYSortEntry *)realloc(
                d->ysort_rect_entries, (size_t)ncap * sizeof(PbeYSortEntry));
            if (no) d->ysort_rect_order = no;
            if (ne) d->ysort_rect_entries = ne;
            if (!no || !ne) {
                d->sc->render_pending = 1;
                d->sc->instance_full_dirty = 1;
                d->sc->order_full_dirty = 1;
                d->sc->border_style_dirty |= old_border_style_dirty;
                d->instance_default_synced = old_instance_default_synced;
                d->order_gpu_synced = old_order_gpu_synced;
                d->instance_state = old_instance_state;
                d->order_state = old_order_state;
                d->extrude_state = old_extrude_state;
                (void)ID3D12GraphicsCommandList_Close(frame->list);
                LeaveCriticalSection(&d->sc->lock);
                SetLastHRESULT(d, E_OUTOFMEMORY);
                return 0;
            }
            d->ysort_rect_cap = ncap;
        }
        for (UINT32 i = 0u; i < rc_n; ++i) {
            UINT32 slot = d->sc->render_order[i];
            d->ysort_rect_entries[i].slot = slot;
            d->ysort_rect_entries[i].order = i;
            if (slot == INVALID_SLOT) {
                d->ysort_rect_entries[i].z = 0;
                d->ysort_rect_entries[i].sort_y = 0.0f;
            } else {
                uint8_t m = d->sc->scene.material ? d->sc->scene.material[slot] : 0u;
                d->ysort_rect_entries[i].z = d->sc->scene.z_index[slot];
                d->ysort_rect_entries[i].sort_y = (m & 2u) ? 0.0f
                    : (d->sc->scene.y[slot] + d->sc->scene.h[slot]);
            }
        }
        if (rc_n > 1u)
            qsort(d->ysort_rect_entries, rc_n, sizeof(PbeYSortEntry), YSortEntryCmp);
        for (UINT32 i = 0u; i < rc_n; ++i)
            d->ysort_rect_order[i] = d->ysort_rect_entries[i].slot;
        rect_order_src = d->ysort_rect_order;
    }

    if (!render_identity && d->order_buffer &&
        (d->y_sort_enabled || d->sc->order_full_dirty ||
         d->sc->render_count != d->order_gpu_synced)) {
        if (d->order_state != D3D12_RESOURCE_STATE_COPY_DEST) {
            D3D12_RESOURCE_BARRIER *b = &barriers[barrier_count++];
            memset(b, 0, sizeof(*b));
            b->Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
            b->Transition.pResource = d->order_buffer;
            b->Transition.Subresource = D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;
            b->Transition.StateBefore = d->order_state;
            b->Transition.StateAfter = D3D12_RESOURCE_STATE_COPY_DEST;
            d->order_state = D3D12_RESOURCE_STATE_COPY_DEST;
        }
        if (barrier_count)
            ID3D12GraphicsCommandList_ResourceBarrier(frame->list, barrier_count, barriers);
        barrier_count = 0;
        UploadOrderData(d, frame, order_offset, rect_order_src, d->y_sort_enabled);
        D3D12_RESOURCE_BARRIER *b = &barriers[barrier_count++];
        memset(b, 0, sizeof(*b));
        b->Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
        b->Transition.pResource = d->order_buffer;
        b->Transition.Subresource = D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;
        b->Transition.StateBefore = D3D12_RESOURCE_STATE_COPY_DEST;
        b->Transition.StateAfter = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
        d->order_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
    } else if (!render_identity && d->order_buffer &&
               d->order_state != D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE) {
        D3D12_RESOURCE_BARRIER *b = &barriers[barrier_count++];
        memset(b, 0, sizeof(*b));
        b->Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
        b->Transition.pResource = d->order_buffer;
        b->Transition.Subresource = D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;
        b->Transition.StateBefore = d->order_state;
        b->Transition.StateAfter = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
        d->order_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
    }
    if (barrier_count) {
        ID3D12GraphicsCommandList_ResourceBarrier(frame->list, barrier_count, barriers);
        barrier_count = 0;
    }
    if (d->extrude_draw_active && d->sc->extrude && d->sc->used &&
        frame->extrude_mapped && frame->extrude_upload) {
        if (d->sc->extrude_dirty || extrude_resized) {
            UINT32 copy_cnt = d->sc->used;
            if (copy_cnt > d->sc->extrude_capacity) copy_cnt = d->sc->extrude_capacity;
            if (copy_cnt > d->gpu_extrude_capacity) copy_cnt = d->gpu_extrude_capacity;
            if (d->extrude_state != D3D12_RESOURCE_STATE_COPY_DEST) {
                Transition(frame->list, d->extrude_buffer, d->extrude_state,
                           D3D12_RESOURCE_STATE_COPY_DEST);
                d->extrude_state = D3D12_RESOURCE_STATE_COPY_DEST;
            }
            if (copy_cnt) {
                memcpy(frame->extrude_mapped, d->sc->extrude,
                       (size_t)copy_cnt * sizeof(PbeRectExtrude));
                ID3D12GraphicsCommandList_CopyBufferRegion(
                    frame->list, d->extrude_buffer, 0, frame->extrude_upload, 0,
                    (UINT64)copy_cnt * sizeof(PbeRectExtrude));
            }
            Transition(frame->list, d->extrude_buffer, D3D12_RESOURCE_STATE_COPY_DEST,
                       D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE);
            d->extrude_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
            d->sc->extrude_dirty = 0;
        } else if (d->extrude_state != D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE) {
            Transition(frame->list, d->extrude_buffer, d->extrude_state,
                       D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE);
            d->extrude_state = D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE;
        }
    }
    } /* percorso di upload/scene standard; MAX procedurale non legge buffer istanza */

    if (barrier_count)
        ID3D12GraphicsCommandList_ResourceBarrier(frame->list, barrier_count, barriers);

    render_count = d->procedural_draw_active ? d->procedural_count : d->sc->render_count;
    if (d->z_order_active && !d->procedural_draw_active) {
        int z_push_ok = 1;
        if (d->sc->z_nonzero_count == 0u && d->sc->blend_nonzero_count == 0u &&
            d->sc->clip_nonzero_count == 0u && !d->y_sort_enabled) {
            z_push_ok = ZDrawPushEx(d, 0, 0.0f, PBE_Z_RECT, 0u, d->sc->render_count, 0u, 0u, 0u);
        } else {
            for (UINT32 i = 0; i < d->sc->render_count; ++i) {
                UINT32 slot = rect_order_src[i];
                float sy;
                uint8_t m;
                if (slot == INVALID_SLOT) continue;
                m = d->sc->scene.material ? d->sc->scene.material[slot] : 0u;
                sy = (m & 2u) ? 0.0f
                    : (d->sc->scene.y[slot] + d->sc->scene.h[slot]);
                if (!ZDrawPushEx(d, d->sc->scene.z_index[slot], sy, PBE_Z_RECT,
                                 i, 1u, i,
                                 SceneSlotBlend(d->sc->blend_mode, d->sc->blend_capacity, slot),
                                 SceneSlotClip(d->sc->clip_id, d->sc->clip_capacity, slot))) {
                    z_push_ok = 0;
                    break;
                }
            }
        }
        if (!z_push_ok) {
            d->sc->render_pending = 1;
            d->sc->instance_full_dirty = 1;
            d->sc->order_full_dirty = 1;
            d->sc->border_style_dirty |= old_border_style_dirty;
            d->instance_default_synced = old_instance_default_synced;
            d->order_gpu_synced = old_order_gpu_synced;
            d->instance_state = old_instance_state;
            d->order_state = old_order_state;
            (void)ID3D12GraphicsCommandList_Close(frame->list);
            LeaveCriticalSection(&d->sc->lock);
            SetLastHRESULT(d, E_OUTOFMEMORY);
            return 0;
        }
    }
    memcpy(clear, d->clear_color, sizeof(clear));
    d->sc->render_pending = 0;
    LeaveCriticalSection(&d->sc->lock);

    /* Testi: stesso command list, stesso frame. Upload selettivo (vedi sopra). */
    if (d->profile_enabled) {
        d->profile_prepare_ns = ProfileTicksToNs(d, ProfileCounter() - profile_prepare_start);
        profile_stage_start = ProfileCounter();
    }
    hr = SpritePrepare(d, frame, &sprite_draw,
                       &sprite_direct_upload, &sprite_identity);
    if (FAILED(hr)) {
        SetLastHRESULT(d, hr);
        RollbackRenderFrame(d, frame->list, old_instance_state, old_order_state,
                            old_instance_default_synced, old_order_gpu_synced,
                            old_border_style_dirty);
        return 0;
    }
    if (d->lighting_enabled && d->light_pipeline) {
        hr = EnsureMaterialPipelines(d);
        if (FAILED(hr)) {
            SetLastHRESULT(d, hr);
            RollbackRenderFrame(d, frame->list, old_instance_state, old_order_state,
                                old_instance_default_synced, old_order_gpu_synced,
                                old_border_style_dirty);
            return 0;
        }
    }
    hr = LinePrepare(d, frame);
    if (FAILED(hr)) {
        SetLastHRESULT(d, hr);
        RollbackRenderFrame(d, frame->list, old_instance_state, old_order_state,
                            old_instance_default_synced, old_order_gpu_synced,
                            old_border_style_dirty);
        return 0;
    }
    if (d->profile_enabled) {
        d->profile_prepare_ns += ProfileTicksToNs(
            d, ProfileCounter() - profile_stage_start);
        profile_text_start = ProfileCounter();
    }
    hr = TextPrepare(d, frame, &text_glyphs);
    if (d->profile_enabled) {
        d->profile_text_ns = ProfileTicksToNs(d, ProfileCounter() - profile_text_start);
        profile_record_start = ProfileCounter();
    }
    if (SUCCEEDED(hr)) hr = TilemapPrepare(d, frame);
    if (SUCCEEDED(hr)) hr = ParticlePrepare(d, frame);
    if (FAILED(hr)) {
        SetLastHRESULT(d, hr);
        RollbackRenderFrame(d, frame->list, old_instance_state, old_order_state,
                            old_instance_default_synced, old_order_gpu_synced,
                            old_border_style_dirty);
        return 0;
    }

    if (d->z_order_active) ZDrawMergeTypes(d);

    /* Illuminazione, dopo ogni attesa che elabora messaggi e dopo l'azzeramento
       di render_pending: una modifica fatta da una callback durante le attese
       precedenti e' gia' inclusa, una successiva richiede da sola un nuovo frame.
       Una snapshot nativa per tipo di widget agganciato, target della dimensione
       corrente, poi le luci visibili nello slot del frame (fence gia' atteso;
       nessuna copia GPU: lo shader legge l'upload). Spenta: nessun lavoro. */
    const int post_active = d->bloom_enabled || d->tonemap_mode != PBE_TONEMAP_NONE ||
                            d->color_space == PBE_COLORSPACE_LINEAR ||
                            (d->tonemap_exposure > 0.0f && d->tonemap_exposure != 1.0f);
    lighting = d->lighting_enabled && d->light_pipeline;
    composite = d->light_pipeline &&
        (lighting || d->reflection_enabled || d->reflection_count > 0u || post_active);
    if (composite) {
        if (lighting) (void)LightResolveTargetsEx(&d->lights, LightSnapshot, LightTargetGen);
        hr = EnsureLightTargets(d, lighting && d->sprite_normal_maps_active);
        if (SUCCEEDED(hr) && d->bloom_enabled) hr = EnsureBloomTargets(d);
        if (SUCCEEDED(hr) && (d->shadow_count || d->reflection_count))
            hr = ResolveTrackedBounds(d);
        if (SUCCEEDED(hr) && lighting) hr = LightPrepare(d, frame, &light_draw);
        if (SUCCEEDED(hr)) hr = ShadowPrepare(d, frame, &shadow_count);
        if (SUCCEEDED(hr)) hr = ReflectionPrepare(d, frame, &reflection_draw);
        if (FAILED(hr)) {
            SetLastHRESULT(d, hr);
            RollbackRenderFrame(d, frame->list, old_instance_state, old_order_state,
                                old_instance_default_synced, old_order_gpu_synced,
                                old_border_style_dirty);
            return 0;
        }
    }

    rtv.ptr = d->rtv_start + (SIZE_T)backbuffer_index * d->rtv_stride;
    D3D12_CPU_DESCRIPTOR_HANDLE scene_rtv = rtv;
    D3D12_RESOURCE_BARRIER to_target[4];
    memset(to_target, 0, sizeof(to_target));
    to_target[0].Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
    to_target[0].Transition.pResource = d->backbuffers[backbuffer_index];
    to_target[0].Transition.Subresource = D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;
    to_target[0].Transition.StateBefore = D3D12_RESOURCE_STATE_PRESENT;
    to_target[0].Transition.StateAfter = D3D12_RESOURCE_STATE_RENDER_TARGET;
    if (composite) {
        /* Rect/Sprite/Text disegnano nel target scena con le stesse PSO
           (stesso formato del backbuffer); la composizione scrive il backbuffer. */
        to_target[1] = to_target[0];
        to_target[1].Transition.pResource = d->light_scene_rt;
        to_target[1].Transition.StateBefore = D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE;
        if (lighting) {
            to_target[2] = to_target[1];
            to_target[2].Transition.pResource = d->light_unlit_rt;
            if (d->sprite_normal_maps_active) {
                to_target[3] = to_target[1];
                to_target[3].Transition.pResource = d->light_normal_rt;
            }
        }
        scene_rtv = ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->light_rtv_heap);
    }
    const UINT target_barriers = composite
        ? (lighting ? (d->sprite_normal_maps_active ? 4u : 3u) : 2u) : 1u;
    const UINT target_count = lighting
        ? (d->sprite_normal_maps_active ? 3u : 2u) : 1u;
    ID3D12GraphicsCommandList_ResourceBarrier(frame->list, target_barriers, to_target);
    ID3D12GraphicsCommandList_OMSetRenderTargets(frame->list, target_count,
                                                  &scene_rtv, lighting ? TRUE : FALSE, NULL);
    /* Scope GPU comparabile al timer GL: ClearRenderTargetView + draw dei rettangoli.
       Esclude le transizioni PRESENT<->RENDER_TARGET, la preparazione e Present. */
    if (d->profile_enabled)
        ID3D12GraphicsCommandList_EndQuery(frame->list, d->profile_query,
            D3D12_QUERY_TYPE_TIMESTAMP, d->frame_index * 2u);
    ID3D12GraphicsCommandList_ClearRenderTargetView(frame->list, scene_rtv, clear, 0, NULL);
    if (lighting) {
        D3D12_CPU_DESCRIPTOR_HANDLE unlit_rtv = scene_rtv;
        const float zero[4] = {0,0,0,0};
        unlit_rtv.ptr += ID3D12Device_GetDescriptorHandleIncrementSize(d->device, D3D12_DESCRIPTOR_HEAP_TYPE_RTV);
        ID3D12GraphicsCommandList_ClearRenderTargetView(frame->list, unlit_rtv, zero, 0, NULL);
        if (d->sprite_normal_maps_active) {
            D3D12_CPU_DESCRIPTOR_HANDLE normal_rtv = scene_rtv;
            normal_rtv.ptr += 2u * ID3D12Device_GetDescriptorHandleIncrementSize(d->device,
                D3D12_DESCRIPTOR_HEAP_TYPE_RTV);
            ID3D12GraphicsCommandList_ClearRenderTargetView(frame->list, normal_rtv,
                                                             zero, 0, NULL);
        }
    }

    if (d->z_order_active) {
        PbeCmdStateCache z_cache;
        memset(&z_cache, 0, sizeof(z_cache));
        z_cache.topology = D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP;
        z_cache.viewport_set = 1;
        z_cache.last_kind = UINT32_MAX;
        ID3D12GraphicsCommandList_RSSetViewports(frame->list, 1, &d->viewport);
        ID3D12GraphicsCommandList_RSSetScissorRects(frame->list, 1, &d->scissor);
        ID3D12GraphicsCommandList_IASetPrimitiveTopology(
            frame->list, D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
        /* La griglia procedurale resta il fondale della scena, prima degli
           oggetti ordinati per Z. */
        if (d->procedural_draw_active && d->procedural_palette_buf) {
            uint32_t constants[18] = {0};
            memcpy(&constants[0], &d->viewport_size[0], sizeof(float));
            memcpy(&constants[1], &d->viewport_size[1], sizeof(float));
            memcpy(&constants[2], &d->procedural_size[0], sizeof(float));
            memcpy(&constants[3], &d->procedural_size[1], sizeof(float));
            constants[4] = d->procedural_palette_count;
            constants[5] = d->procedural_cols;
            memcpy(&constants[6], &d->procedural_origin[0], sizeof(float));
            memcpy(&constants[7], &d->procedural_origin[1], sizeof(float));
            memcpy(&constants[8], &d->procedural_offset[0], sizeof(float));
            memcpy(&constants[9], &d->procedural_offset[1], sizeof(float));
            memcpy(&constants[12], &d->cam_gpu[0], 6u * sizeof(float));
            ID3D12GraphicsCommandList_SetGraphicsRootSignature(
                frame->list, d->procedural_root_signature);
            ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(
                frame->list, 0, 18u, constants, 0);
            ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                frame->list, 1, ID3D12Resource_GetGPUVirtualAddress(d->procedural_palette_buf));
            ID3D12GraphicsCommandList_IASetVertexBuffers(frame->list, 0, 0, NULL);
            ID3D12GraphicsCommandList_SetPipelineState(frame->list,
                d->lighting_enabled ? (d->opaque_mode && d->procedural_pipeline_opaque_mrt
                    ? d->procedural_pipeline_opaque_mrt : d->procedural_pipeline_mrt)
                    : (d->opaque_mode && d->procedural_pipeline_opaque
                    ? d->procedural_pipeline_opaque : d->procedural_pipeline));
            ID3D12GraphicsCommandList_DrawInstanced(
                frame->list, 4u, d->procedural_count, 0u, 0u);
        }
        for (UINT32 i = 0; i < d->z_draw_count; ) {
            const PbeZDrawItem *item = &d->z_draw_items[i];
            UINT32 start = item->start, count = item->count;
            UINT32 j = i + 1u;
            float layer_cam_buf[6];
            const float *layer_cam;
            while (j < d->z_draw_count) {
                const PbeZDrawItem *next = &d->z_draw_items[j];
                if (next->z != item->z || next->type != item->type ||
                    next->blend_mode != item->blend_mode ||
                    next->clip_id != item->clip_id ||
                    next->start != start + count ||
                    (item->type == PBE_Z_LINE && d->ln && d->ln->extrude_count)) break;
                count += next->count;
                ++j;
            }
            layer_cam = (d->cam_parallax_count &&
                         CameraComputeLayerMatrix(d, item->z, layer_cam_buf))
                ? layer_cam_buf : d->cam_gpu;
            if (item->type == PBE_Z_RECT) {
                if (render_identity && !d->procedural_draw_active &&
                    !d->extrude_draw_active && !d->y_sort_enabled &&
                    item->blend_mode == 0u && item->clip_id == 0u &&
                    layer_cam == d->cam_gpu &&
                    (d->palette_pipeline || d->fast_pipeline)) {
                    RecordRectFastDraw(d, frame, count, direct_instance_upload,
                                       palette_mode, rounded_active, border_active,
                                       rect_constants, rect_constant_count, &z_cache);
                } else {
                    RecordRectZDraw(d, frame->list, start, count,
                                    rect_constants, rect_constant_count,
                                    d->extrude_draw_active, item->z, layer_cam,
                                    item->blend_mode, item->clip_id, &z_cache);
                }
            } else if (item->type == PBE_Z_SPRITE) {
                RecordSpriteDraw(d, frame, start, count,
                                 sprite_direct_upload, sprite_identity,
                                 item->z, layer_cam,
                                 item->blend_mode, item->clip_id, &z_cache);
            } else if (item->type == PBE_Z_LINE) {
                RecordLineDraw(d, frame->list, start, count, item->slot,
                               item->z, layer_cam,
                               item->blend_mode, item->clip_id, &z_cache);
            } else if (item->type == PBE_Z_PARTICLE) {
                RecordParticleDraw(d, frame, start, count,
                                   item->z, layer_cam,
                                   item->blend_mode, item->clip_id, &z_cache);
            } else if (item->type == PBE_Z_TILEMAP) {
                RecordTilemapDraw(d, frame, start, count,
                                  item->z, layer_cam,
                                  item->blend_mode, item->clip_id, &z_cache);
            } else {
                RecordTextDraw(d, frame->list, start, count,
                               item->z, layer_cam,
                               item->blend_mode, item->clip_id, &z_cache);
            }
            i = j;
        }
        if (z_cache.has_custom_scissor)
            ID3D12GraphicsCommandList_RSSetScissorRects(frame->list, 1, &d->scissor);
    } else if (render_count && (d->procedural_draw_active || d->instance_buffer)) {
        ID3D12GraphicsCommandList_RSSetViewports(frame->list, 1, &d->viewport);
        ID3D12GraphicsCommandList_RSSetScissorRects(frame->list, 1, &d->scissor);
        ID3D12GraphicsCommandList_IASetPrimitiveTopology(
            frame->list, D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);

        if (d->procedural_draw_active && d->procedural_palette_buf) {
            uint32_t constants[18] = {0};
            memcpy(&constants[0], &d->viewport_size[0], sizeof(float));
            memcpy(&constants[1], &d->viewport_size[1], sizeof(float));
            memcpy(&constants[2], &d->procedural_size[0], sizeof(float));
            memcpy(&constants[3], &d->procedural_size[1], sizeof(float));
            constants[4] = d->procedural_palette_count;
            constants[5] = d->procedural_cols;
            memcpy(&constants[6], &d->procedural_origin[0], sizeof(float));
            memcpy(&constants[7], &d->procedural_origin[1], sizeof(float));
            memcpy(&constants[8], &d->procedural_offset[0], sizeof(float));
            memcpy(&constants[9], &d->procedural_offset[1], sizeof(float));
            memcpy(&constants[12], &d->cam_gpu[0], 6u * sizeof(float));
            ID3D12GraphicsCommandList_SetGraphicsRootSignature(
                frame->list, d->procedural_root_signature);
            ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(
                frame->list, 0, 18u, constants, 0);
            ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(
                frame->list, 1, ID3D12Resource_GetGPUVirtualAddress(d->procedural_palette_buf));
            ID3D12GraphicsCommandList_IASetVertexBuffers(frame->list, 0, 0, NULL);
            ID3D12GraphicsCommandList_SetPipelineState(frame->list,
        d->lighting_enabled ? (d->opaque_mode && d->procedural_pipeline_opaque_mrt
                    ? d->procedural_pipeline_opaque_mrt : d->procedural_pipeline_mrt) : (d->opaque_mode && d->procedural_pipeline_opaque
                    ? d->procedural_pipeline_opaque : d->procedural_pipeline));
            ID3D12GraphicsCommandList_DrawInstanced(frame->list, 4u, render_count, 0u, 0u);
        } else if (render_identity && !d->extrude_draw_active &&
                   ((palette_mode && d->palette_pipeline) || d->fast_pipeline)) {
            RecordRectFastDraw(d, frame, render_count, direct_instance_upload,
                               palette_mode, rounded_active, border_active,
                               rect_constants, rect_constant_count, NULL);
        } else if (d->order_buffer) {
            RecordRectZDraw(d, frame->list, 0u, render_count,
                            rect_constants, rect_constant_count,
                            d->extrude_draw_active, 0, d->cam_gpu, 0u, 0u, NULL);
        }
    }
    if (d->profile_enabled)
        ID3D12GraphicsCommandList_EndQuery(frame->list, d->profile_query,
            D3D12_QUERY_TYPE_TIMESTAMP, d->frame_index * 2u + 1u);
    if (!d->z_order_active)
        RecordTilemapDraw(d, frame, 0u, d->tilemap_draw_count, 0, d->cam_gpu, 0u, 0u, NULL);
    if (!d->z_order_active)
        RecordSpriteDraw(d, frame, 0u, sprite_draw, sprite_direct_upload, sprite_identity,
                         0, d->cam_gpu, 0u, 0u, NULL);
    if (!d->z_order_active)
        RecordLineAllRuns(d, frame->list);
    if (!d->z_order_active)
        RecordParticleDraw(d, frame, 0u, d->particle_draw_count, 0, d->cam_gpu, 0u, 0u, NULL);
    /* I testi sopra le sprite, linee e i rettangoli, nello stesso render pass. Il timer GPU
       del benchmark full termina prima del percorso testo, come il timer GL. */
    if (!d->z_order_active)
        RecordTextDraw(d, frame->list, 0u, text_glyphs, 0, d->cam_gpu, 0u, 0u, NULL);
    /* Luci sopra l'intera scena (ogni widget, GIF e corsia procedurale), poi
       composizione sul backbuffer: scena * (ambiente + somma delle luci). */
    if (composite) RecordLightPasses(d, frame, rtv, light_draw, shadow_count,
                                     reflection_draw);
    /* Shared final effect includes every widget, GIF frame and procedural lane. */
    RecordVignetteDraw(d, frame->list);

    D3D12_RESOURCE_BARRIER to_present;
    memset(&to_present, 0, sizeof(to_present));
    to_present.Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
    to_present.Transition.pResource = d->backbuffers[backbuffer_index];
    to_present.Transition.Subresource = D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;
    to_present.Transition.StateBefore = D3D12_RESOURCE_STATE_RENDER_TARGET;
    to_present.Transition.StateAfter = D3D12_RESOURCE_STATE_PRESENT;
    if (d->shot_request == 1) {
        D3D12_RESOURCE_DESC bb_desc = ID3D12Resource_GetDesc(d->backbuffers[backbuffer_index]);
        UINT shot_w = (UINT)bb_desc.Width;
        UINT shot_h = bb_desc.Height;
        hr = EnsureShotBuffer(d, shot_w, shot_h);
        if (FAILED(hr)) {
            SetLastHRESULT(d, hr);
            RollbackRenderFrame(d, frame->list, old_instance_state, old_order_state,
                                old_instance_default_synced, old_order_gpu_synced,
                                old_border_style_dirty);
            return 0;
        }
        /* RENDER_TARGET -> COPY_SOURCE -> copia nel readback -> PRESENT. */
        D3D12_RESOURCE_BARRIER to_copy = to_present;
        D3D12_TEXTURE_COPY_LOCATION shot_dst, shot_src;
        to_copy.Transition.StateAfter = D3D12_RESOURCE_STATE_COPY_SOURCE;
        ID3D12GraphicsCommandList_ResourceBarrier(frame->list, 1, &to_copy);
        memset(&shot_dst, 0, sizeof(shot_dst));
        memset(&shot_src, 0, sizeof(shot_src));
        shot_dst.pResource = d->shot_buffer;
        shot_dst.Type = D3D12_TEXTURE_COPY_TYPE_PLACED_FOOTPRINT;
        shot_dst.PlacedFootprint.Offset = 0;
        shot_dst.PlacedFootprint.Footprint.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
        shot_dst.PlacedFootprint.Footprint.Width = shot_w;
        shot_dst.PlacedFootprint.Footprint.Height = shot_h;
        shot_dst.PlacedFootprint.Footprint.Depth = 1;
        shot_dst.PlacedFootprint.Footprint.RowPitch = d->shot_pitch;
        shot_src.pResource = d->backbuffers[backbuffer_index];
        shot_src.Type = D3D12_TEXTURE_COPY_TYPE_SUBRESOURCE_INDEX;
        shot_src.SubresourceIndex = 0;
        ID3D12GraphicsCommandList_CopyTextureRegion(frame->list, &shot_dst, 0, 0, 0,
                                                    &shot_src, NULL);
        to_present.Transition.StateBefore = D3D12_RESOURCE_STATE_COPY_SOURCE;
        d->shot_request = 2;   /* la copia e' stata registrata in questo frame */
    }
    ID3D12GraphicsCommandList_ResourceBarrier(frame->list, 1, &to_present);

    if (d->profile_enabled) {
        ID3D12GraphicsCommandList_ResolveQueryData(
            frame->list, d->profile_query, D3D12_QUERY_TYPE_TIMESTAMP,
            d->frame_index * 2u, 2u, d->profile_readback,
            (UINT64)d->frame_index * 2u * sizeof(UINT64));
    }

    hr = ID3D12GraphicsCommandList_Close(frame->list);
    if (FAILED(hr)) {
        SetLastHRESULT(d, hr);
        RollbackRenderFrame(d, NULL, old_instance_state, old_order_state,
                            old_instance_default_synced, old_order_gpu_synced,
                            old_border_style_dirty);
        return 0;
    }
    if (d->profile_enabled)
        d->profile_record_ns = ProfileTicksToNs(d, ProfileCounter() - profile_record_start);
    if (d->profile_enabled) profile_stage_start = ProfileCounter();
    ID3D12CommandQueue_ExecuteCommandLists(d->queue, 1, (ID3D12CommandList **)&frame->list);
    if (d->profile_enabled)
        d->profile_submit_ns = ProfileTicksToNs(d, ProfileCounter() - profile_stage_start);
    if (d->sprite_uploaded_count && d->sp) {
        PbeSpriteScene *sp = d->sp;
        EnterCriticalSection(&sp->lock);
        for (UINT32 k = 0u; k < d->sprite_uploaded_count; ++k) {
            UINT32 id = d->sprite_uploaded_ids[k];
            if (id < sp->tex_count && sp->textures[id].gen == d->sprite_uploaded_gens[k])
                PbeSpriteTexUploaded(sp, id);
        }
        {
            int still_dirty = 0;
            for (UINT32 i = 0u; i < sp->tex_count; ++i) {
                if (sp->textures[i].gpu_dirty) { still_dirty = 1; break; }
            }
            sp->tex_dirty = still_dirty;
        }
        LeaveCriticalSection(&sp->lock);
        d->sprite_uploaded_count = 0u;
    }

    /* Il fence viene accodato SUBITO dopo ExecuteCommandLists, prima di Present.
       Cosi' la GPU puo' completare draw + signal mentre il thread CPU entra in
       DXGI Present. Il fence protegge allocator e upload (lavoro della queue),
       non attende il compositor: la disponibilita' del backbuffer resta gestita
       da DXGI tramite GetCurrentBackBufferIndex e la normale present queue. */
    UINT64 signal_value = d->next_fence + 1u;
    /* Presentazione "paced": ogni frame viene disegnato (throughput GPU/CPU
       invariato) ma Present(1) parte solo quando la swap chain ha uno slot
       libero (waitable, latenza 1 = una volta per refresh) e senza bloccare.
       Il vblank scambia sempre un frame intero: niente tearing. */
    int do_present = 1;
    if (d->present_paced) {
        if (d->frame_wait_acquired) {
            do_present = 1;
        } else if (d->frame_wait != NULL &&
                   WaitForSingleObject(d->frame_wait, 0) == WAIT_OBJECT_0) {
            d->frame_wait_acquired = 1;
            do_present = 1;
        } else {
            do_present = 0;
        }
    }
    if (d->profile_enabled) profile_stage_start = ProfileCounter();
    HRESULT signal_hr = ID3D12CommandQueue_Signal(d->queue, d->fence, signal_value);
    if (d->profile_enabled)
        d->profile_signal_ns = ProfileTicksToNs(d, ProfileCounter() - profile_stage_start);
    if (FAILED(signal_hr)) {
        SetLastHRESULT(d, signal_hr);
        return 0;
    }
    d->next_fence = signal_value;
    frame->fence_value = signal_value;
    /* Fence del backbuffer aggiornato solo se il frame viene presentato: un frame
       ridisegnato sullo stesso backbuffer senza Present e' gia' ordinato dalla
       stessa queue, e attenderlo sulla CPU azzererebbe la pipeline CPU/GPU. */
    if (do_present) d->backbuffer_fence[backbuffer_index] = signal_value;
    d->upload_acquired = 0;

    /* Il ritmo viene sincronizzato direttamente con i refresh del display.
       Se il target e' un divisore esatto della frequenza del monitor,
       present_interval (2 per 30 FPS su 60 Hz, 4 su 120 Hz, ecc.) evita di
       combinare un timer software con Present(1) e un limiter CPU. */
    if (d->profile_enabled) profile_stage_start = ProfileCounter();
    if (!do_present) {
        hr = S_OK;
        d->last_present_occluded = 0;
    } else {
        d->frame_wait_acquired = 0;
        if (d->present_paced)
            hr = IDXGISwapChain3_Present(d->swapchain, 1u, 0u);
        else
            hr = IDXGISwapChain3_Present(d->swapchain,
                                         d->vsync_enabled ? d->present_interval : 0u,
                                         d->present_flags);
        d->last_present_occluded = (hr == DXGI_STATUS_OCCLUDED);
    }
    if (d->profile_enabled)
        d->profile_present_ns = ProfileTicksToNs(d, ProfileCounter() - profile_stage_start);
    if (FAILED(hr) && hr != DXGI_STATUS_OCCLUDED) SetLastHRESULT(d, hr);
    if (d->profile_enabled) {
        d->profile_last_frame = d->frame_index;
        d->profile_has_result = 1;
    }
    d->frame_index = (d->frame_index + 1u) % FRAME_COUNT;
    return SUCCEEDED(hr) || hr == DXGI_STATUS_OCCLUDED;
}

/*
 * Richiede un nuovo frame. Se il message loop è attivo, più richieste vengono
 * accorpate in un solo RENDER_MESSAGE. Fuori dal loop resta il flag pending:
 * il rendering iniziale di Dx12Loop (o Dx12Draw sul thread finestra) lo
 * consumerà senza avviare un secondo message pump.
 */
static void RequestRender(DX *d)
{
    if (!d) return;
    EnterCriticalSection(&d->sc->lock);
    d->sc->render_pending = 1;
    LeaveCriticalSection(&d->sc->lock);
    WakeLoop(d);
}

/*
 * Sottoclasse temporanea installata da Dx12Init sulla finestra esistente.
 * Tutti i messaggi normali vengono inoltrati alla WndProc originale di
 * pbe_window.c: tastiera, mouse, focus, chiusura e gli eventi futuri restano
 * quindi responsabilità del modulo Window.
 * DX12 intercetta soltanto le invalidazioni e il proprio messaggio di wake.
 */
/*
 * Se il target e' un divisore esatto del refresh del monitor, usa il
 * sincronismo nativo di DXGI: Present(N) mantiene ogni frame per N refresh.
 * Questo elimina il battimento tra il limiter QPC e Present(1).
 * DXGI accetta SyncInterval da 0 a 4; per rapporti non rappresentabili si
 * mantiene il limiter software ad alta risoluzione con Present(1).
 */
static void RefreshDisplayTiming(DX *d)
{
    typedef HRESULT (WINAPI *PfnDwmGetTiming)(HWND, DWM_TIMING_INFO *);
    static PfnDwmGetTiming s_dwm_timing = NULL;
    static LONG s_dwm_resolved = 0;
    double period = 0.0;
    UINT nominal_hz = 0u;
    if (!d) return;

    if (InterlockedCompareExchange(&s_dwm_resolved, 1, 0) == 0) {
        HMODULE mod = GetModuleHandleW(L"dwmapi.dll");
        if (!mod) mod = LoadLibraryW(L"dwmapi.dll");
        if (mod) {
            union { FARPROC fp; PfnDwmGetTiming fn; } u;
            u.fp = GetProcAddress(mod, "DwmGetCompositionTimingInfo");
            s_dwm_timing = u.fn;
        }
    }

    if (s_dwm_timing && d->profile_qpc_frequency > 0u) {
        DWM_TIMING_INFO ti;
        memset(&ti, 0, sizeof(ti));
        ti.cbSize = sizeof(ti);
        if (SUCCEEDED(s_dwm_timing(NULL, &ti)) && ti.qpcRefreshPeriod > 0u) {
            double p = (double)ti.qpcRefreshPeriod / (double)d->profile_qpc_frequency;
            if (p >= 0.001 && p <= 0.1) {
                period = p;
                nominal_hz = (UINT)(1.0 / p + 0.5);
            }
        }
    }

    if (period <= 0.0) {
        UINT raw_hz = 0u;
        HMONITOR mon = d->win ? MonitorFromWindow(d->win, MONITOR_DEFAULTTONEAREST) : NULL;
        if (mon) {
            MONITORINFOEXW mi;
            memset(&mi, 0, sizeof(mi));
            mi.cbSize = sizeof(mi);
            if (GetMonitorInfoW(mon, (MONITORINFO *)&mi)) {
                DEVMODEW dm;
                memset(&dm, 0, sizeof(dm));
                dm.dmSize = sizeof(dm);
                if (EnumDisplaySettingsExW(mi.szDevice, ENUM_CURRENT_SETTINGS, &dm, 0) &&
                    dm.dmDisplayFrequency > 1u) {
                    raw_hz = (UINT)dm.dmDisplayFrequency;
                }
            }
        }
        if (raw_hz <= 1u && d->win) {
            HDC dc = GetDC(d->win);
            int vref = dc ? GetDeviceCaps(dc, VREFRESH) : 0;
            if (dc) ReleaseDC(d->win, dc);
            if (vref > 1) raw_hz = (UINT)vref;
        }
        if (raw_hz > 1u) {
            if (raw_hz == 23u)      period = 1001.0 / 24000.0;
            else if (raw_hz == 29u) period = 1001.0 / 30000.0;
            else if (raw_hz == 59u) period = 1001.0 / 60000.0;
            else if (raw_hz == 119u) period = 1001.0 / 120000.0;
            else if (raw_hz == 143u) period = 1.0 / 144.0;
            else if (raw_hz == 239u) period = 1.0 / 240.0;
            else                     period = 1.0 / (double)raw_hz;
            nominal_hz = (UINT)(1.0 / period + 0.5);
        }
    }

    d->display_refresh_period = period;
    d->display_nominal_hz = nominal_hz;
}

static UINT SelectPresentInterval(DX *d, UINT fps, int *software)
{
    UINT refresh;
    UINT interval;

    *software = 0;
    if (!d->vsync_enabled) {
        *software = fps != 0u;
        return 0u;
    }
    if (!fps) return 1u;

    if (d->display_nominal_hz <= 1u || d->display_refresh_period <= 0.0)
        RefreshDisplayTiming(d);
    refresh = d->display_nominal_hz;

    if (refresh <= 1u) {
        *software = 1;
        return 1u;
    }

    /* V-Sync limita gia' il frame rate a refresh: un target piu' alto
       non richiede un secondo limiter. */
    if (fps >= refresh) return 1u;

    if ((refresh % fps) == 0u) {
        interval = refresh / fps;
        if (interval >= 1u && interval <= 4u)
            return interval;
    }

    *software = 1;
    return 1u;
}

/* Intervallo del timer di fallback: quando Present(N) governa gia' il ritmo,
   il timer serve soltanto a riattivare il message loop modale. */
static UINT MotionTimerInterval(const DX *d)
{
    LONG fps = InterlockedCompareExchange((volatile LONG *)&d->target_fps, 0, 0);
    UINT interval;
    if (fps <= 0) return MOTION_TICK_MS;
    if (!d->fps_software) return 1u;
    interval = 1000u / (UINT)fps;
    return interval ? interval : 1u;
}

/*
 * Avvia/ferma o riconfigura un singolo WM_TIMER quando esistono oggetti in
 * movimento. Il timer Win32 viene consegnato anche nei message loop modali.
 * QPC, non l'intervallo nominale del timer, determina sempre dt.
 */
static int MotionTimerSync(DX *d)
{
    int want_timer;
    int has_motion;
    int loop_active;
    int ok = 1;
    LARGE_INTEGER now;
    UINT interval = MotionTimerInterval(d);

    EnterCriticalSection(&d->sc->lock);
    has_motion = d->sc->moving_count != 0u || TextHasMotion(d) ||
                 SpriteHasMotion(d) || LineHasMotion(d) ||
                 PbeWorldHasMotion() || PbeMediaHasMotion() ||
                 PbeParticleHasMotion() || CameraHasMotion(d);
    loop_active = InterlockedCompareExchange(&d->loop_running, 0, 0) != 0;
    want_timer = has_motion && (d->modal || !d->frame_wait) &&
                 loop_active && !d->minimized;

    /*
     * Nel percorso normale il frame loop DXGI e' l'unico proprietario del
     * rendering animato. All'inizio del moto sincronizziamo insieme l'orologio
     * della scena e quello del limiter: il primo frame non deve partire con
     * un dt/fps clock ereditato dal periodo di idle.
     */
    if (d->frame_wait && !d->modal && loop_active && has_motion &&
        !d->frame_motion_active) {
        if (!QueryPerformanceCounter(&now)) {
            SetLastHRESULT(d, E_FAIL);
            ok = 0;
        } else {
            d->sc->motion_last_counter = now;
            TextSetClock(d, now);
            SpriteSetClock(d, now);
            LineSetClock(d, now);
            d->cam_last_qpc = now;
            d->cam_clock_valid = CameraHasMotion(d);
            d->motion_last_qpc = now;
            d->motion_clock_valid = 1;
            d->motion_dt_residual = 0.0;
            d->vsync_fast_streak = 0u;
            d->last_present_occluded = 0;
            d->fps_last_counter = now;
            d->fps_clock_valid = d->fps_software &&
                InterlockedCompareExchange(&d->target_fps, 0, 0) > 0;
            d->frame_motion_active = 1;
        }
    } else if (!has_motion || d->modal || !d->frame_wait || !loop_active) {
        d->frame_motion_active = 0;
        if (!has_motion) {
            d->fps_clock_valid = 0;
            d->motion_clock_valid = 0;
            d->motion_dt_residual = 0.0;
            d->vsync_fast_streak = 0u;
            d->last_present_occluded = 0;
            d->frame_motion_dt_valid = 0;
        } else if (!loop_active && !d->motion_clock_valid && QueryPerformanceCounter(&now)) {
            d->motion_last_qpc = now;
            d->motion_clock_valid = 1;
            d->motion_dt_residual = 0.0;
        }
    }

    if (want_timer && (!d->motion_timer_active ||
                       d->motion_timer_interval != interval)) {
        if (d->motion_timer_active) {
            KillTimer(d->win, d->motion_timer_id);
            d->motion_timer_active = 0;
        }
        if (!QueryPerformanceCounter(&now)) {
            SetLastHRESULT(d, E_FAIL);
            ok = 0;
        } else {
            d->sc->motion_last_counter = now;
            TextSetClock(d, now);
            SpriteSetClock(d, now);
            LineSetClock(d, now);
            d->cam_last_qpc = now;
            d->cam_clock_valid = CameraHasMotion(d);
        }
        if (ok) {
            if (!SetTimer(d->win, MOTION_TIMER_ID, interval, NULL)) {
                SetLastHRESULT(d, HRESULT_FROM_WIN32(GetLastError()));
                ok = 0;
            } else {
                d->motion_timer_id = MOTION_TIMER_ID;
                d->motion_timer_interval = interval;
                d->motion_timer_active = 1;
            }
        }
    } else if (!want_timer && d->motion_timer_active) {
        KillTimer(d->win, d->motion_timer_id);
        d->motion_timer_active = 0;
        d->motion_timer_interval = 0u;
    }
    LeaveCriticalSection(&d->sc->lock);
    return ok;
}

/*
 * Limita gli aggiornamenti animati al massimo FPS richiesto.
 * QPC mantiene la deadline in tick interi; un waitable timer ad alta
 * risoluzione evita l'arrotondamento del vecchio timeout in millisecondi.
 * Gli ultimi 100 us vengono rifiniti con QPC per ridurre il jitter.
 * Il wait continua a processare i messaggi Win32: niente polling Python,
 * thread aggiuntivi o timeBeginPeriod globale.
 */
static int WaitForFrameRate(DX *d)
{
    LONG fps = InterlockedCompareExchange(&d->target_fps, 0, 0);
    LARGE_INTEGER now;
    LONGLONG frequency = d->sc->qpc_frequency.QuadPart;
    LONGLONG interval;
    LONGLONG deadline;

    if (fps <= 0 || !d->fps_software) {
        d->fps_clock_valid = 0;
        return 1;
    }

    if (!QueryPerformanceCounter(&now)) {
        SetLastHRESULT(d, E_FAIL);
        return 0;
    }

    /* Primo frame dopo avvio/ripresa: nessuna attesa artificiale. */
    if (!d->fps_clock_valid) {
        d->fps_last_counter = now;
        d->fps_clock_valid = 1;
        return 1;
    }

    interval = frequency / (LONGLONG)fps;
    if (interval < 1) interval = 1;
    deadline = d->fps_last_counter.QuadPart + interval;

    while (now.QuadPart < deadline) {
        LONGLONG spin_ticks = 0;
        LONGLONG wait_deadline = deadline;
        DWORD result;

        if (d->fps_timer_high_res) {
            spin_ticks = frequency / (1000000LL / FPS_SPIN_TAIL_US);
            if (spin_ticks < 1) spin_ticks = 1;
            if (spin_ticks > interval / 10LL) spin_ticks = interval / 10LL;
            wait_deadline -= spin_ticks;
        }

        if (now.QuadPart < wait_deadline) {
            if (d->fps_timer) {
                LONGLONG remaining = wait_deadline - now.QuadPart;
                ULONGLONG due_100ns =
                    ((ULONGLONG)remaining * 10000000ULL +
                     (ULONGLONG)frequency - 1ULL) / (ULONGLONG)frequency;
                LARGE_INTEGER due;
                HANDLE timer = d->fps_timer;

                if (due_100ns < 1ULL) due_100ns = 1ULL;
                if (due_100ns > (ULONGLONG)LLONG_MAX) due_100ns = (ULONGLONG)LLONG_MAX;
                due.QuadPart = -(LONGLONG)due_100ns;
                if (!SetWaitableTimer(timer, &due, 0, NULL, NULL, FALSE)) {
                    SetLastHRESULT(d, HRESULT_FROM_WIN32(GetLastError()));
                    return 0;
                }

                result = MsgWaitForMultipleObjectsEx(1, &timer, INFINITE,
                                                     QS_ALLINPUT, MWMO_INPUTAVAILABLE);
            } else {
                /* Fallback solo se Windows non ha creato alcun waitable timer. */
                LONGLONG remaining = wait_deadline - now.QuadPart;
                ULONGLONG milliseconds =
                    ((ULONGLONG)remaining * 1000ULL + (ULONGLONG)frequency - 1ULL) /
                    (ULONGLONG)frequency;
                DWORD timeout = milliseconds > (ULONGLONG)MAXDWORD
                              ? MAXDWORD : (DWORD)milliseconds;
                if (timeout == 0u) timeout = 1u;
                result = MsgWaitForMultipleObjectsEx(0, NULL, timeout,
                                                     QS_ALLINPUT, MWMO_INPUTAVAILABLE);
            }

            if (result == WAIT_FAILED) {
                SetLastHRESULT(d, HRESULT_FROM_WIN32(GetLastError()));
                return 0;
            }

            if (d->fps_timer && result == WAIT_OBJECT_0) {
                /* Il timer e' scaduto: ricontrolla QPC, mai fidarsi del solo segnale. */
            } else if ((!d->fps_timer && result == WAIT_TIMEOUT) ||
                       result == WAIT_OBJECT_0 + (d->fps_timer ? 1u : 0u)) {
                MSG msg;
                while (PeekMessageW(&msg, NULL, 0, 0, PM_REMOVE)) {
                    if (msg.message == WM_QUIT) return 0;
                    TranslateMessage(&msg);
                    DispatchMessageW(&msg);
                    if (InterlockedCompareExchange(&d->quit_requested, 0, 0) != 0)
                        return 0;
                }
                if (InterlockedCompareExchange(&d->quit_requested, 0, 0) != 0)
                    return 0;
                /* SetFps puo' essere stato richiamato durante DispatchMessage. */
                if (!d->fps_clock_valid) return 1;
                fps = InterlockedCompareExchange(&d->target_fps, 0, 0);
                if (fps <= 0) {
                    d->fps_clock_valid = 0;
                    return 1;
                }
                interval = frequency / (LONGLONG)fps;
                if (interval < 1) interval = 1;
                deadline = d->fps_last_counter.QuadPart + interval;
            } else {
                SetLastHRESULT(d, E_FAIL);
                return 0;
            }

            if (!QueryPerformanceCounter(&now)) {
                SetLastHRESULT(d, E_FAIL);
                return 0;
            }
            continue;
        }

        /* Ultima frazione di attesa: spin brevissimo solo con timer high-res. */
        if (spin_ticks > 0) {
            do {
                if (!QueryPerformanceCounter(&now)) {
                    SetLastHRESULT(d, E_FAIL);
                    return 0;
                }
            } while (now.QuadPart < deadline);
        }
        break;
    }

    /* Evita il recupero a raffica dopo uno stallo; in regime stabile conserva
       la cadenza QPC senza accumulare l'errore di arrotondamento dei frame. */
    if (now.QuadPart - deadline >= interval)
        d->fps_last_counter = now;
    else
        d->fps_last_counter.QuadPart = deadline;
    return 1;
}

/* API nativa: fps=0 lascia il solo V-Sync; intervallo valido 1..1000. */
int SetFps(DX *d, UINT32 fps)
{
    if (!d || GetContext() != d) {
        InterlockedExchange(&g_last_hresult, (LONG)DXGI_ERROR_INVALID_CALL);
        return 0;
    }
    if (fps > 1000u) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }

    d->present_interval = SelectPresentInterval(d, fps, &d->fps_software);
    d->motion_dt_residual = 0.0;
    d->vsync_fast_streak = 0u;
    d->last_present_occluded = 0;
    InterlockedExchange(&d->target_fps, (LONG)fps);
    d->fps_clock_valid = 0;
    if (!MotionTimerSync(d)) return 0;

    /* Nel fallback software, se il limite cambia durante un movimento,
       la nuova cadenza parte da adesso. Nel percorso hardware il ritmo e'
       gia' determinato dai refresh e da Present(N). */
    if (d->fps_software && fps &&
        InterlockedCompareExchange(&d->loop_running, 0, 0) != 0) {
        int has_motion;
        LARGE_INTEGER now;
        EnterCriticalSection(&d->sc->lock);
        has_motion = d->sc->moving_count != 0u || TextHasMotion(d) ||
                     SpriteHasMotion(d) || LineHasMotion(d) ||
                     PbeWorldHasMotion() || PbeMediaHasMotion() || CameraHasMotion(d);
        LeaveCriticalSection(&d->sc->lock);
        if (has_motion) {
            if (!QueryPerformanceCounter(&now)) {
                SetLastHRESULT(d, E_FAIL);
                return 0;
            }
            d->fps_last_counter = now;
            d->fps_clock_valid = 1;
        }
    }
    SetLastHRESULT(d, S_OK);
    return 1;
}

/* Attiva/disattiva V-Sync senza ricreare finestra o swap chain.
   V-Sync off usa Present(0); ALLOW_TEARING viene usato solo se supportato. */
/* Imposta il numero massimo di frame presentati ma non ancora completati.
   1 privilegia la latenza; FRAME_COUNT consente il massimo throughput del
   renderer senza superare il numero di allocator/upload buffer disponibili. */
int SetMaxFrameLatency(DX *d, UINT32 latency)
{
    IDXGISwapChain2 *swap2 = NULL;
    HRESULT hr;
    if (!d || GetContext() != d || latency < 1u || latency > FRAME_COUNT) {
        InterlockedExchange(&g_last_hresult, (LONG)E_INVALIDARG);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if (InterlockedCompareExchange(&d->loop_running, 0, 0) != 0) {
        SetLastHRESULT(d, DXGI_ERROR_INVALID_CALL);
        return 0;
    }
    if (latency == d->max_frame_latency) {
        SetLastHRESULT(d, S_OK);
        return 1;
    }
    hr = IDXGISwapChain3_QueryInterface(d->swapchain, &IID_IDXGISwapChain2,
                                        (void **)&swap2);
    if (FAILED(hr) || !swap2) {
        SetLastHRESULT(d, FAILED(hr) ? hr : E_NOINTERFACE);
        return 0;
    }
    hr = IDXGISwapChain2_SetMaximumFrameLatency(swap2, d->present_paced ? 1u : latency);
    IDXGISwapChain2_Release(swap2);
    if (FAILED(hr)) {
        SetLastHRESULT(d, hr);
        return 0;
    }
    d->max_frame_latency = latency;
    SetLastHRESULT(d, S_OK);
    return 1;
}

int SetOpaqueMode(DX *d, UINT32 enabled)
{
    if (!d || GetContext() != d || enabled > 1u) {
        InterlockedExchange(&g_last_hresult, (LONG)E_INVALIDARG);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if (InterlockedCompareExchange(&d->loop_running, 0, 0) != 0) {
        SetLastHRESULT(d, DXGI_ERROR_INVALID_CALL);
        return 0;
    }
    if (enabled && !d->fast_pipeline_opaque) {
        SetLastHRESULT(d, E_NOINTERFACE);
        return 0;
    }
    d->opaque_mode = (int)enabled;
    SetLastHRESULT(d, S_OK);
    return 1;
}

int SetVSync(DX *d, UINT32 enabled)
{
    LONG fps;
    LARGE_INTEGER now;
    if (!d || GetContext() != d || enabled > 1u) {
        InterlockedExchange(&g_last_hresult, (LONG)E_INVALIDARG);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if (d->vsync_enabled == (int)enabled) {
        SetLastHRESULT(d, S_OK);
        return 1;
    }

    d->vsync_enabled = (int)enabled;
    /* PBE_PRESENT_MODE (solo con V-Sync off):
         (assente)/tearing : Present(0, ALLOW_TEARING), uncapped, puo' strappare
         paced             : draw uncapped + Present(1) una volta per refresh,
                             senza bloccare: tear-free E throughput invariato
         dwm               : Present(0) senza tearing, ritmo legato al DWM */
    {
        char mode[16] = {0};
        int has = GetEnvironmentVariableA("PBE_PRESENT_MODE", mode, (DWORD)sizeof(mode)) > 0;
        int paced = !enabled && has && lstrcmpiA(mode, "paced") == 0;
        int dwm = !enabled && has && lstrcmpiA(mode, "dwm") == 0;
        IDXGISwapChain2 *swap2 = NULL;
        d->present_paced = paced && d->frame_wait != NULL;
        d->present_flags = (!enabled && d->tearing_supported && !paced && !dwm)
            ? DXGI_PRESENT_ALLOW_TEARING : 0u;
        if (SUCCEEDED(IDXGISwapChain3_QueryInterface(d->swapchain, &IID_IDXGISwapChain2,
                                                     (void **)&swap2)) && swap2) {
            (void)IDXGISwapChain2_SetMaximumFrameLatency(
                swap2, d->present_paced ? 1u : (d->max_frame_latency ? d->max_frame_latency : 1u));
            IDXGISwapChain2_Release(swap2);
        }
    }
    fps = InterlockedCompareExchange(&d->target_fps, 0, 0);
    d->present_interval = SelectPresentInterval(d, (UINT)fps, &d->fps_software);
    d->motion_dt_residual = 0.0;
    d->vsync_fast_streak = 0u;
    d->last_present_occluded = 0;
    d->fps_clock_valid = 0;

    if (InterlockedCompareExchange(&d->loop_running, 0, 0) != 0 &&
        d->frame_motion_active && d->fps_software && fps > 0) {
        if (!QueryPerformanceCounter(&now)) {
            SetLastHRESULT(d, E_FAIL);
            return 0;
        }
        d->fps_last_counter = now;
        d->fps_clock_valid = 1;
    }
    if (!MotionTimerSync(d)) return 0;
    SetLastHRESULT(d, S_OK);
    return 1;
}

static void MotionResetClock(DX *d)
{
    LARGE_INTEGER now;
    if (!QueryPerformanceCounter(&now)) return;
    EnterCriticalSection(&d->sc->lock);
    if (d->sc->moving_count)
        d->sc->motion_last_counter = now;
    LeaveCriticalSection(&d->sc->lock);
    EnterCriticalSection(&d->tx->lock);
    if (d->tx->moving_count)
        d->tx->motion_last_counter = now;
    LeaveCriticalSection(&d->tx->lock);
    SpriteSetClock(d, now);
    LineSetClock(d, now);
    PbeWorldResetClock();
    PbeMediaResetClock();
    PbeParticleResetClock();
    d->motion_last_qpc = now;
    d->motion_clock_valid = 1;
    d->motion_dt_residual = 0.0;
    d->vsync_fast_streak = 0u;
    d->last_present_occluded = 0;
    d->frame_motion_dt_valid = 0;
}

static double MotionComputeFrameDt(DX *d, double *out_media_dt)
{
    LARGE_INTEGER now;
    double raw_dt, dt;
    LONGLONG freq = d->sc->qpc_frequency.QuadPart;
    if (out_media_dt) *out_media_dt = 0.0;
    if (freq <= 0) freq = (LONGLONG)d->profile_qpc_frequency;
    if (freq <= 0 || !QueryPerformanceCounter(&now)) return 0.0;
    if (!d->motion_clock_valid) {
        d->motion_last_qpc = now;
        d->motion_clock_valid = 1;
        d->motion_dt_residual = 0.0;
        return 0.0;
    }
    raw_dt = (double)(now.QuadPart - d->motion_last_qpc.QuadPart) / (double)freq;
    d->motion_last_qpc = now;
    if (raw_dt <= 0.0) return 0.0;
    if (out_media_dt) *out_media_dt = raw_dt > 0.25 ? 0.25 : raw_dt;
    if (raw_dt > 0.05) raw_dt = 0.05;

    if (d->vsync_enabled && !d->fps_software && d->display_refresh_period > 0.0) {
        const double T = d->display_refresh_period *
            (double)(d->present_interval ? d->present_interval : 1u);
        if (raw_dt >= 0.50 * T && raw_dt <= 1.50 * T) {
            d->vsync_fast_streak = 0u;
            dt = T;
            d->motion_dt_residual += (raw_dt - T);
            if (fabs(d->motion_dt_residual) > 1.5 * T) {
                RefreshDisplayTiming(d);
                d->motion_dt_residual = 0.0;
            }
        } else if (raw_dt > 1.50 * T) {
            double k = floor(raw_dt / T + 0.5);
            d->vsync_fast_streak = 0u;
            dt = k * T;
            if (dt > 0.05) dt = 0.05;
            d->motion_dt_residual = 0.0;
        } else {
            const UINT max_fast = d->max_frame_latency ? d->max_frame_latency : 1u;
            if (InterlockedCompareExchange(&d->loop_running, 0, 0) != 0 &&
                !d->last_present_occluded && d->vsync_fast_streak < max_fast) {
                ++d->vsync_fast_streak;
                dt = T;
            } else {
                dt = raw_dt;
                d->motion_dt_residual = 0.0;
            }
        }
    } else if (!d->vsync_enabled && d->fps_software) {
        LONG fps = InterlockedCompareExchange(&d->target_fps, 0, 0);
        if (fps > 0) {
            const double T = 1.0 / (double)fps;
            if (raw_dt >= 0.75 * T && raw_dt <= 1.25 * T)
                dt = T;
            else
                dt = raw_dt;
        } else {
            dt = raw_dt;
        }
    } else {
        dt = raw_dt;
    }
    return dt;
}

/* La scena (in pbe_rect.dll) fa l'integrazione; tutti i moduli condividono un solo dt. */
static int MotionStep(DX *d)
{
    double media_dt = 0.0;
    double dt = MotionComputeFrameDt(d, &media_dt);
    float ts = d->time_scale;
    if (!(ts > 0.0f)) {
        d->frame_motion_dt = 0.0;
        d->frame_motion_dt_valid = 1;
        d->world_step_done = 1;
        return 0;
    }
    dt *= (double)ts;
    media_dt *= (double)ts;
    int r = PbeSceneMotionStepDt(d->sc, dt);
    int t = PbeTextMotionStepDt(d->tx, dt);
    int s = PbeSpriteMotionStepDt(d->sp, dt);
    int l = PbeLineMotionStepDt(d->ln, dt);
    int w = PbeWorldMotionStepDt(dt);
    int m = PbeMediaMotionStepDt(media_dt);
    int p = PbeParticleMotionStepDt(dt);
    d->frame_motion_dt = dt;
    d->frame_motion_dt_valid = 1;
    d->world_step_done = 1;
    if (r < 0 || t < 0 || s < 0 || l < 0 || w < 0 || m < 0 || p < 0) {
        SetLastHRESULT(d, E_FAIL);
        return 0;
    }
    return r || t || s || l || w || m || p;
}

/* Callback registrata in pbe_rect.dll: unico canale scena -> renderer. */
static int Dx12Notify(void *ctx, unsigned what)
{
    DX *d = (DX *)ctx;
    switch (what) {
    case PBE_NOTIFY_WAKE:   WakeLoop(d);           return 1;
    case PBE_NOTIFY_RENDER: RequestRender(d);      return 1;
    case PBE_NOTIFY_MOTION: return MotionTimerSync(d);
    }
    return 0;
}


/* Callback registrata in pbe_text.dll: stesso canale, stesse azioni. Il wake
   imposta anche il flag "frame richiesto" della scena (Render lo controlla). */
static int Dx12TextNotify(void *ctx, unsigned what)
{
    DX *d = (DX *)ctx;
    switch (what) {
    case PBE_NOTIFY_WAKE:
    case PBE_NOTIFY_RENDER: RequestRender(d);      return 1;
    case PBE_NOTIFY_MOTION: return MotionTimerSync(d);
    }
    return 0;
}

static LRESULT CALLBACK Dx12SubclassProc(HWND hwnd, UINT message,
                                         WPARAM wparam, LPARAM lparam,
                                         UINT_PTR uIdSubclass, DWORD_PTR dwRefData)
{
    DX *d = (DX *)dwRefData;
    LRESULT result;
    (void)uIdSubclass;

    if (!d || d->win != hwnd)
        return DefSubclassProc(hwnd, message, wparam, lparam);

    if (message == RENDER_MESSAGE) {
        int motion_active;
        InterlockedExchange(&d->wake_pending, 0);
        /* Il frame corrente consumera' render_pending dopo il fence: mai Render annidato. */
        if (InterlockedCompareExchange(&d->fence_wait_active, 0, 0) != 0)
            return 0;
        EnterCriticalSection(&d->sc->lock);
        motion_active = d->sc->moving_count != 0u || TextHasMotion(d) ||
                        SpriteHasMotion(d) || LineHasMotion(d) ||
                        PbeWorldHasMotion() || PbeMediaHasMotion() ||
                        PbeParticleHasMotion() || CameraHasMotion(d);
        LeaveCriticalSection(&d->sc->lock);

        /* Durante il movimento il frame loop (waitable DXGI o WM_TIMER)
           scandisce gia' i frame. Un render immediato qui aggiungerebbe un
           frame fuori cadenza proprio all'avvio o quando cambia la scena. */
        if (InterlockedCompareExchange(&d->loop_running, 0, 0) != 0 &&
            !motion_active) {
            if (!Render(d, 0) && IsDeviceLostHRESULT(GetLastHRESULT(d))) {
                InterlockedExchange(&d->device_lost, 1);
                InterlockedExchange(&d->quit_requested, 1);
            }
        }
        return 0;
    }

    if (message == WM_TIMER && (UINT_PTR)wparam == d->motion_timer_id) {
        /* Il tick verra' recuperato dal prossimo frame; non rientrare in MotionStep/Render. */
        if (InterlockedCompareExchange(&d->fence_wait_active, 0, 0) != 0)
            return 0;
        if (InterlockedCompareExchange(&d->loop_running, 0, 0) != 0 &&
            MotionStep(d)) {
            if (!Render(d, 1) && IsDeviceLostHRESULT(GetLastHRESULT(d))) {
                InterlockedExchange(&d->device_lost, 1);
                InterlockedExchange(&d->quit_requested, 1);
            }
        }
        return 0;
    }

    /* Prima lascia che la DLL Window elabori il messaggio (incluso WM_CLOSE
       che puo' essere annullato dal callback utente). Solo dopo la gestione
       Win32 viene richiesta la sincronizzazione/render DX12. */
    result = DefSubclassProc(hwnd, message, wparam, lparam);

    switch (message) {
    case WM_DESTROY:
        InterlockedExchange(&d->quit_requested, 1);
        break;

    case WM_PAINT:
        /* PBE_NOPAINT evita il disegno GDI; ValidateRect evita WM_PAINT
           ripetuti anche se la WndProc originale usa DefWindowProc. */
        ValidateRect(hwnd, NULL);
        RequestRender(d);
        break;

    case WM_SIZE:
        d->minimized = (wparam == SIZE_MINIMIZED) || IsIconic(hwnd);
        (void)MotionTimerSync(d);
        if (!d->minimized) RequestRender(d);
        break;

    case WM_WINDOWPOSCHANGED:
    case WM_DPICHANGED:
    case WM_DISPLAYCHANGE:
        /* WM_SIZE viene spesso inviato sincronicamente da DefWindowProc e
           non viene quindi restituito separatamente da GetMessage. */
        d->minimized = IsIconic(hwnd);
        if (message == WM_DISPLAYCHANGE || message == WM_WINDOWPOSCHANGED)
            RefreshDisplayTiming(d);
        if (!d->minimized) RequestRender(d);
        break;

    case WM_ENTERSIZEMOVE:
        /* Durante il drag il loop principale non gira: il timer prende il testimone. */
        d->modal = 1;
        (void)MotionTimerSync(d);
        break;

    case WM_EXITSIZEMOVE:
        d->modal = 0;
        MotionResetClock(d);
        (void)MotionTimerSync(d);
        RequestRender(d);
        break;

    case WM_SYSCOMMAND:
        /* DefWindowProc gestisce lo spostamento/ridimensionamento con un
           message loop modale. La sottoclasse continua a ricevere e gestire
           RENDER_MESSAGE anche dentro quel loop; questa richiesta finale
           assicura un frame aggiornato all'uscita dal trascinamento. */
        if ((wparam & 0xFFF0u) == SC_SIZE ||
            (wparam & 0xFFF0u) == SC_MOVE) {
            d->minimized = IsIconic(hwnd);
            if (!d->minimized) RequestRender(d);
        }
        break;
    }

    return result;
}

static void ReleaseDxResources(DX *d)
{
    if (!d) return;
    if (d->motion_timer_active && IsWindow(d->win))
        KillTimer(d->win, d->motion_timer_id);
    d->motion_timer_active = 0;
    ReleaseSpriteGpu(d);
    ReleaseLineGpu(d);
    ReleaseTextGpu(d);
    ReleaseParticleGpu(d);
    ReleaseRectExtrudeBuffer(d);
    ReleaseFrameUploads(d);
    FlushRetiredResources(d, 1);
    if (d->shot_buffer) {
        ID3D12Resource_Release(d->shot_buffer);
        d->shot_buffer = NULL;
        d->shot_bytes = 0u;
    }
    if (d->profile_readback) {
        ID3D12Resource_Release(d->profile_readback);
        d->profile_readback = NULL;
    }
    if (d->profile_query) {
        ID3D12QueryHeap_Release(d->profile_query);
        d->profile_query = NULL;
    }
    PsoCacheSave(d);
    ReleaseDynamicGpuBuffers(d);
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        if (d->frames[i].list) ID3D12GraphicsCommandList_Release(d->frames[i].list);
        if (d->frames[i].allocator) ID3D12CommandAllocator_Release(d->frames[i].allocator);
    }
    ReleaseRectPipelines(d);
    if (d->vignette_pipeline) ID3D12PipelineState_Release(d->vignette_pipeline);
    if (d->vignette_root) ID3D12RootSignature_Release(d->vignette_root);
    d->vignette_pipeline = NULL;
    d->vignette_root = NULL;
    ReleaseBloomTargets(d);
    ReleaseLightTargets(d);
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        FrameResources *f = &d->frames[i];
        if (f->light_upload) {
            if (f->light_mapped) ID3D12Resource_Unmap(f->light_upload, 0, NULL);
            ID3D12Resource_Release(f->light_upload);
        }
        if (f->shadow_upload) {
            if (f->shadow_mapped) ID3D12Resource_Unmap(f->shadow_upload, 0, NULL);
            ID3D12Resource_Release(f->shadow_upload);
        }
        if (f->shadow_contour_upload) {
            if (f->shadow_contour_mapped) ID3D12Resource_Unmap(f->shadow_contour_upload, 0, NULL);
            ID3D12Resource_Release(f->shadow_contour_upload);
        }
        if (f->shadow_vertex_upload) {
            if (f->shadow_vertex_mapped) ID3D12Resource_Unmap(f->shadow_vertex_upload, 0, NULL);
            ID3D12Resource_Release(f->shadow_vertex_upload);
        }
        if (f->reflection_upload) {
            if (f->reflection_mapped) ID3D12Resource_Unmap(f->reflection_upload, 0, NULL);
            ID3D12Resource_Release(f->reflection_upload);
        }
        f->light_upload = NULL;
        f->light_mapped = NULL;
        f->light_capacity = f->light_count = 0u;
        f->light_version = 0u;
        f->shadow_upload = NULL;
        f->shadow_mapped = NULL;
        f->shadow_capacity = 0u;
        f->shadow_contour_upload = NULL;
        f->shadow_contour_mapped = NULL;
        f->shadow_contour_capacity = 0u;
        f->shadow_vertex_upload = NULL;
        f->shadow_vertex_mapped = NULL;
        f->shadow_vertex_capacity = 0u;
        f->reflection_upload = NULL;
        f->reflection_mapped = NULL;
        f->reflection_capacity = 0u;
    }
    if (d->bloom_up_pso) ID3D12PipelineState_Release(d->bloom_up_pso);
    if (d->bloom_down_pso) ID3D12PipelineState_Release(d->bloom_down_pso);
    if (d->bloom_prefilter_pso) ID3D12PipelineState_Release(d->bloom_prefilter_pso);
    if (d->bloom_step_root) ID3D12RootSignature_Release(d->bloom_step_root);
    if (d->bloom_prefilter_root) ID3D12RootSignature_Release(d->bloom_prefilter_root);
    if (d->bloom_rtv_heap) ID3D12DescriptorHeap_Release(d->bloom_rtv_heap);
    if (d->bloom_srv_heap) ID3D12DescriptorHeap_Release(d->bloom_srv_heap);
    d->bloom_up_pso = NULL;
    d->bloom_down_pso = NULL;
    d->bloom_prefilter_pso = NULL;
    d->bloom_step_root = NULL;
    d->bloom_prefilter_root = NULL;
    d->bloom_rtv_heap = NULL;
    d->bloom_srv_heap = NULL;
    d->bloom_enabled = 0;
    if (d->light_pipeline) ID3D12PipelineState_Release(d->light_pipeline);
    if (d->light_root) ID3D12RootSignature_Release(d->light_root);
    if (d->light_comp_pipeline) ID3D12PipelineState_Release(d->light_comp_pipeline);
    if (d->light_comp_root) ID3D12RootSignature_Release(d->light_comp_root);
    if (d->light_rtv_heap) ID3D12DescriptorHeap_Release(d->light_rtv_heap);
    if (d->light_srv_heap) ID3D12DescriptorHeap_Release(d->light_srv_heap);
    d->light_pipeline = NULL;
    d->light_root = NULL;
    d->light_comp_pipeline = NULL;
    d->light_comp_root = NULL;
    d->light_rtv_heap = NULL;
    d->light_srv_heap = NULL;
    d->lighting_enabled = 0;
    d->shadows_enabled = 0;
    d->reflection_enabled = 0;
    for (UINT32 i = 0u; i < d->shadow_count; ++i) ShadowBoxGeometryFree(&d->shadow_boxes[i]);
    free(d->shadow_boxes);
    d->shadow_boxes = NULL;
    d->shadow_count = d->shadow_capacity = 0u;
    free(d->reflection_surfaces);
    d->reflection_surfaces = NULL;
    d->reflection_count = d->reflection_capacity = 0u;
    free(d->tracked_bounds); d->tracked_bounds = NULL;
    free(d->snapshot_ids); d->snapshot_ids = NULL;
    free(d->snapshot_indices); d->snapshot_indices = NULL;
    free(d->snapshot_xywh); d->snapshot_xywh = NULL;
    free(d->snapshot_state); d->snapshot_state = NULL;
    free(d->snapshot_rotation); d->snapshot_rotation = NULL;
    free(d->alpha_outline_xy); d->alpha_outline_xy = NULL;
    free(d->alpha_outline_contours); d->alpha_outline_contours = NULL;
    d->alpha_outline_vertex_capacity = d->alpha_outline_contour_capacity = 0u;
    free(d->ysort_rect_order); d->ysort_rect_order = NULL;
    free(d->ysort_rect_entries); d->ysort_rect_entries = NULL;
    d->ysort_rect_cap = 0u;
    free(d->ysort_sprite_order); d->ysort_sprite_order = NULL;
    free(d->ysort_sprite_entries); d->ysort_sprite_entries = NULL;
    d->ysort_sprite_cap = 0u;
    free(d->cam_parallax); d->cam_parallax = NULL;
    d->cam_parallax_count = d->cam_parallax_capacity = 0u;
    d->snapshot_capacity = 0u;
    LightStoreFree(&d->lights);
    if (d->procedural_palette_buf) {
        if (d->procedural_palette_mapped)
            ID3D12Resource_Unmap(d->procedural_palette_buf, 0, NULL);
        ID3D12Resource_Release(d->procedural_palette_buf);
        d->procedural_palette_buf = NULL;
    }
    d->procedural_palette_mapped = NULL;
    d->procedural_palette_gpu_cap = 0u;
    free(d->procedural_palette);
    d->procedural_palette = NULL;
    d->procedural_palette_cap = 0u;
    d->procedural_palette_count = 0u;
    ReleaseBackbuffers(d);
    if (d->rtv_heap) ID3D12DescriptorHeap_Release(d->rtv_heap);
    if (d->frame_wait) CloseHandle(d->frame_wait);
    d->frame_wait = NULL;
    if (d->fps_timer) CloseHandle(d->fps_timer);
    d->fps_timer = NULL;
    d->fps_timer_high_res = 0;
    if (d->swapchain) IDXGISwapChain3_Release(d->swapchain);
    if (d->fence) ID3D12Fence_Release(d->fence);
    if (d->queue) ID3D12CommandQueue_Release(d->queue);
    if (d->adapter3) { IDXGIAdapter3_Release(d->adapter3); d->adapter3 = NULL; }
    if (d->device) ID3D12Device_Release(d->device);
    if (d->fence_event) CloseHandle(d->fence_event);
    d->rtv_heap = NULL;
    d->swapchain = NULL;
    d->fence = NULL;
    d->queue = NULL;
    d->device = NULL;
    d->fence_event = NULL;
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        d->frames[i].list = NULL;
        d->frames[i].allocator = NULL;
    }
}

static void RectPsoCommon(D3D12_GRAPHICS_PIPELINE_STATE_DESC *pso_desc,
                          ID3D12RootSignature *root)
{
    memset(pso_desc, 0, sizeof(*pso_desc));
    pso_desc->pRootSignature = root;
    pso_desc->BlendState.RenderTarget[0].BlendEnable = TRUE;
    pso_desc->BlendState.RenderTarget[0].SrcBlend = D3D12_BLEND_SRC_ALPHA;
    pso_desc->BlendState.RenderTarget[0].DestBlend = D3D12_BLEND_INV_SRC_ALPHA;
    pso_desc->BlendState.RenderTarget[0].BlendOp = D3D12_BLEND_OP_ADD;
    pso_desc->BlendState.RenderTarget[0].SrcBlendAlpha = D3D12_BLEND_ONE;
    pso_desc->BlendState.RenderTarget[0].DestBlendAlpha = D3D12_BLEND_INV_SRC_ALPHA;
    pso_desc->BlendState.RenderTarget[0].BlendOpAlpha = D3D12_BLEND_OP_ADD;
    pso_desc->BlendState.RenderTarget[0].RenderTargetWriteMask = D3D12_COLOR_WRITE_ENABLE_ALL;
    pso_desc->SampleMask = UINT_MAX;
    pso_desc->RasterizerState.FillMode = D3D12_FILL_MODE_SOLID;
    pso_desc->RasterizerState.CullMode = D3D12_CULL_MODE_NONE;
    pso_desc->RasterizerState.DepthClipEnable = TRUE;
    pso_desc->DepthStencilState.DepthEnable = FALSE;
    pso_desc->DepthStencilState.DepthWriteMask = D3D12_DEPTH_WRITE_MASK_ZERO;
    pso_desc->DepthStencilState.DepthFunc = D3D12_COMPARISON_FUNC_ALWAYS;
    pso_desc->PrimitiveTopologyType = D3D12_PRIMITIVE_TOPOLOGY_TYPE_TRIANGLE;
    pso_desc->NumRenderTargets = 1;
    pso_desc->RTVFormats[0] = DXGI_FORMAT_R8G8B8A8_UNORM;
    pso_desc->SampleDesc.Count = 1;
}

/* Fullscreen color vignette: hardware blending composites the already drawn
   scene without sampling an active render target. No intermediate textures,
   descriptors, per-widget data or size-dependent allocations are needed. */
static const char HLSL_VIGNETTE[] =
"cbuffer Settings : register(b0) { float4 shape; float4 tint; };\n"
"struct V { float4 p : SV_Position; };\n"
"V VSVignette(uint id : SV_VertexID) {\n"
"  V o; float2 uv = float2((id << 1) & 2, id & 2);\n"
"  o.p = float4(uv * float2(2,-2) + float2(-1,1), 0, 1); return o; }\n"
"float4 PSVignette(V i) : SV_Target {\n"
"  float2 q = i.p.xy / shape.xy * 2 - 1;\n"
"  float t = saturate((length(q) - shape.z) / shape.w);\n"
"  return float4(tint.rgb, tint.a * t * t * (3 - 2 * t)); }\n";

static HRESULT CreateVignettePipeline(DX *d)
{
    HRESULT hr;
    ID3DBlob *signature = NULL, *errors = NULL, *vs = NULL, *ps = NULL;
    ID3D12RootSignature *root = NULL;
    ID3D12PipelineState *pipeline = NULL;
    D3D12_ROOT_PARAMETER param;
    D3D12_ROOT_SIGNATURE_DESC rs;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso;
    memset(&param, 0, sizeof(param));
    param.ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
    param.Constants.Num32BitValues = 8;
    param.ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
    memset(&rs, 0, sizeof(rs));
    rs.NumParameters = 1;
    rs.pParameters = &param;
    hr = D3D12SerializeRootSignature(&rs, D3D_ROOT_SIGNATURE_VERSION_1,
                                    &signature, &errors);
    if (FAILED(hr)) goto done;
    if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
    hr = ID3D12Device_CreateRootSignature(d->device, 0,
        ID3D10Blob_GetBufferPointer(signature), ID3D10Blob_GetBufferSize(signature),
        &IID_ID3D12RootSignature, (void **)&root);
    if (FAILED(hr)) goto done;
    hr = PbeD3DCompile(HLSL_VIGNETTE, sizeof(HLSL_VIGNETTE) - 1u,
        NULL, NULL, NULL, "VSVignette", "vs_5_0",
        D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &vs, &errors);
    if (FAILED(hr)) goto done;
    if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
    hr = PbeD3DCompile(HLSL_VIGNETTE, sizeof(HLSL_VIGNETTE) - 1u,
        NULL, NULL, NULL, "PSVignette", "ps_5_0",
        D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &ps, &errors);
    if (FAILED(hr)) goto done;
    RectPsoCommon(&pso, root);
    /* Preserve the completed scene's alpha, including transparent clear. */
    pso.BlendState.RenderTarget[0].SrcBlendAlpha = D3D12_BLEND_ZERO;
    pso.BlendState.RenderTarget[0].DestBlendAlpha = D3D12_BLEND_ONE;
    pso.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
    pso.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
    pso.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
    pso.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    hr = ID3D12Device_CreateGraphicsPipelineState(d->device, &pso,
        &IID_ID3D12PipelineState, (void **)&pipeline);
    if (FAILED(hr)) goto done;
    d->vignette_root = root;
    d->vignette_pipeline = pipeline;
    root = NULL;
    pipeline = NULL;
done:
    if (pipeline) ID3D12PipelineState_Release(pipeline);
    if (root) ID3D12RootSignature_Release(root);
    if (ps) ID3D10Blob_Release(ps);
    if (vs) ID3D10Blob_Release(vs);
    if (errors) ID3D10Blob_Release(errors);
    if (signature) ID3D10Blob_Release(signature);
    return hr;
}

static void RecordVignetteDraw(DX *d, ID3D12GraphicsCommandList *list)
{
    if (!d->vignette_enabled || d->vignette_intensity == 0.0f) return;
    float constants[8] = { (float)d->width, (float)d->height,
        d->vignette_radius, d->vignette_softness,
        d->vignette_color[0], d->vignette_color[1], d->vignette_color[2],
        d->vignette_intensity };
    ID3D12GraphicsCommandList_RSSetViewports(list, 1, &d->viewport);
    ID3D12GraphicsCommandList_RSSetScissorRects(list, 1, &d->scissor);
    ID3D12GraphicsCommandList_SetGraphicsRootSignature(list, d->vignette_root);
    ID3D12GraphicsCommandList_SetPipelineState(list, d->vignette_pipeline);
    ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 8, constants, 0);
    ID3D12GraphicsCommandList_IASetPrimitiveTopology(list,
        D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
    ID3D12GraphicsCommandList_IASetVertexBuffers(list, 0, 0, NULL);
    ID3D12GraphicsCommandList_DrawInstanced(list, 3, 1, 0, 0);
}

/* ========================================================================= */
/* Illuminazione 2D: Point Light                                             */
/* ========================================================================= */
/* Architettura (deferred 2D leggera, con target normale 2.5D opzionale):
     1. Senza normal map, Rect/Sprite/Text disegnano scena e UNLIT nel MRT a due target.
        Quando c'e' una normal map, la PSO MRT a tre target aggiunge le normali.
     2. Target luce float16 pulito con l'ambiente; tutte le Point Light visibili
        in UN draw instanced: un quad per luce, blending additivo, costo
        proporzionale all'area illuminata e non al numero di widget.
     3. Composizione: backbuffer = scena * luce, alpha della scena invariato.
   Nessun limite fisso: il buffer delle luci cresce con l'archivio. */
static const char HLSL_POINT_LIGHT[] =
"cbuffer C : register(b0) { float2 vp; float2 camT; float4 camXY; };\n"
"struct L { float2 p; float radius; float falloff; float3 c; float cosInner; float2 dir; float cosOuter; float pad; };\n"
"StructuredBuffer<L> Lights : register(t0);\n"
"struct O { float4 box; uint contourStart; uint contourCount; uint vertexStart; uint pad; };\n"
"struct Contour { uint vertexStart; uint vertexCount; uint2 pad; };\n"
"StructuredBuffer<O> Blockers : register(t1);\n"
"StructuredBuffer<Contour> BlockerContours : register(t2);\n"
"StructuredBuffer<float2> BlockerVertices : register(t3);\n"
"Texture2D<float4> NormalBuffer : register(t4);\n"
"cbuffer S : register(b1) { float blockerCount; float softness; float shadowEnabled; float shadowSamples; float normalMapsEnabled; };\n"
"struct V { float4 pos : SV_Position; float2 local : TEXCOORD0;\n"
"  nointerpolation float2 rf : TEXCOORD1; nointerpolation float3 c : COLOR0;\n"
"  nointerpolation float2 lightPos : TEXCOORD2; float2 worldPos : TEXCOORD3;\n"
"  nointerpolation float4 spot : TEXCOORD4; };\n"
"V VSLight(uint vid : SV_VertexID, uint iid : SV_InstanceID) {\n"
"  L l = Lights[iid];\n"
"  float2 corner = float2(vid & 1, vid >> 1) * 2.0 - 1.0;\n"
"  float2 px = l.p + corner * l.radius;\n"
"  float2 sp = px.x * camXY.xy + px.y * camXY.zw + camT;\n"
"  V o; o.pos = float4(sp / vp * float2(2, -2) + float2(-1, 1), 0, 1);\n"
"  o.local = corner * l.radius; o.rf = float2(l.radius, l.falloff); o.c = l.c;\n"
"  o.lightPos = l.p; o.worldPos = px; o.spot = float4(l.dir, l.cosInner, l.cosOuter);\n"
"  return o; }\n"
"bool PointInShape(float2 p, O shape) {\n"
"  bool inside = false;\n"
"  [loop] for (uint c = 0u; c < shape.contourCount; ++c) {\n"
"    Contour contour = BlockerContours[shape.contourStart + c];\n"
"    if (contour.vertexCount < 3u) continue; uint j = contour.vertexCount - 1u;\n"
"    [loop] for (uint i = 0u; i < contour.vertexCount; ++i) {\n"
"      float2 a = BlockerVertices[contour.vertexStart + i];\n"
"      float2 b = BlockerVertices[contour.vertexStart + j];\n"
"      if ((a.y > p.y) != (b.y > p.y)) {\n"
"        float crossX = (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x;\n"
"        if (p.x < crossX) inside = !inside; } j = i; } } return inside; }\n"
"bool SegmentHits(float2 p0, float2 p1, float2 a, float2 b) {\n"
"  float2 d = p1 - p0, e = b - a, r = a - p0;\n"
"  float denom = d.x * e.y - d.y * e.x; if (abs(denom) < 0.00001) return false;\n"
"  float t = (r.x * e.y - r.y * e.x) / denom;\n"
"  float u = (r.x * d.y - r.y * d.x) / denom;\n"
"  return t > 0.001 && t < 0.995 && u >= 0.0 && u <= 1.0; }\n"
"bool Occluded(float2 light, float2 pixel) {\n"
"  float2 lo = min(light, pixel), hi = max(light, pixel);\n"
"  [loop] for (uint j = 0; j < (uint)blockerCount; ++j) {\n"
"    O shape = Blockers[j]; float4 b = shape.box;\n"
"    if (hi.x < b.x || lo.x > b.z || hi.y < b.y || lo.y > b.w) continue;\n"
"    if (PointInShape(pixel, shape)) continue;\n"
"    [loop] for (uint c = 0u; c < shape.contourCount; ++c) {\n"
"      Contour contour = BlockerContours[shape.contourStart + c];\n"
"      [loop] for (uint k = 0u; k < contour.vertexCount; ++k)\n"
"        if (SegmentHits(light, pixel, BlockerVertices[contour.vertexStart + k],\n"
"            BlockerVertices[contour.vertexStart + ((k + 1u) % contour.vertexCount)])) return true; }\n"
"  } return false; }\n"
"float4 PSLight(V i) : SV_Target {\n"
"  float dist = length(i.local);\n"
"  float t = saturate(1.0 - dist / i.rf.x);\n"
"  if (t <= 0.0) discard;\n"
"  float cone = 1.0;\n"
"  if (i.spot.w > -1.5 && dist > 0.0001) {\n"
"    float cd = dot(i.local / dist, i.spot.xy);\n"
"    if (cd <= i.spot.w) discard;\n"
"    cone = smoothstep(i.spot.w, i.spot.z, cd); }\n"
"  float visibility = 1.0;\n"
"  if (shadowEnabled > 0.5 && blockerCount > 0.5) {\n"
"    static const float2 tap[5] = { float2(0,0), float2(1,0), float2(-1,0), float2(0,1), float2(0,-1) };\n"
"    uint n = min(max((uint)shadowSamples, 1u), 5u); float open = 0.0;\n"
"    [unroll] for (uint k = 0; k < 5; ++k) { if (k >= n) break;\n"
"      float2 source = i.lightPos + tap[k] * softness;\n"
"      open += Occluded(source, i.worldPos) ? 0.0 : 1.0; }\n"
"    visibility = open / n; }\n"
"  float diffuse = 1.0; if (normalMapsEnabled > 0.5) {\n"
"    float3 n = NormalBuffer.Load(int3((int2)i.pos.xy, 0)).xyz;\n"
"    float nl = length(n); n = (nl > 0.0001) ? n / nl : float3(0,0,1);\n"
"    float3 ldir = normalize(float3(-i.local, i.rf.x));\n"
"    diffuse = max(dot(n, ldir), 0.0) / max(ldir.z, 0.0001); }\n"
"  return float4(i.c * pow(t, i.rf.y) * cone * visibility * diffuse, 0); }\n";

static const char HLSL_LIGHT_COMPOSITE[] =
"Texture2D<float4> Scene : register(t0);\n"
"Texture2D<float4> Light : register(t1);\n"
"Texture2D<float4> Unlit : register(t2);\n"
"Texture2D<float4> Bloom : register(t3);\n"
"SamplerState LinearClamp : register(s0);\n"
"struct ReflectionSurface { float4 rect; float4 plane; float4 params; float4 tint; };\n"
"StructuredBuffer<ReflectionSurface> Reflections : register(t4);\n"
"cbuffer R : register(b0) { float lightingEnabled; float reflectionEnabled; float planeY; float opacity; float fadeDistance; float blur; float tintR; float tintG; float tintB; float reflectionCount; float bloomEnabled; float bloomIntensity; float tonemapMode; float tonemapExposure; float linearSpace; };\n"
"float3 SrgbToLin(float3 c) { return pow(max(c, 0.0), 2.2); }\n"
"float3 LinToSrgb(float3 c) { return pow(max(c, 0.0), 1.0 / 2.2); }\n"
"struct V { float4 p : SV_Position; };\n"
"V VSComposite(uint id : SV_VertexID) {\n"
"  V o; float2 uv = float2((id << 1) & 2, id & 2);\n"
"  o.p = float4(uv * float2(2, -2) + float2(-1, 1), 0, 1); return o; }\n"
"float3 ReflectAt(float3 base, float2 pixel, float4 rect, float4 plane, float depth,\n"
"                 float op, float fade, float blurRadius, float3 tint) {\n"
"  if (pixel.x < rect.x || pixel.x >= rect.z || pixel.y < rect.y || pixel.y >= rect.w || fade <= 0.0 || depth <= 0.0) return base;\n"
"  float2 edge = plane.zw - plane.xy; float edgeLength = length(edge);\n"
"  if (edgeLength <= 0.0001) return base;\n"
"  float2 tangent = edge / edgeLength, normal = float2(-tangent.y, tangent.x);\n"
"  float along = dot(pixel - plane.xy, tangent), distance = dot(pixel - plane.xy, normal);\n"
"  if (along < 0.0 || along > edgeLength || distance <= 0.0 || distance > depth) return base;\n"
"  uint w, h; Scene.GetDimensions(w, h);\n"
"  float amount = op * (1.0 - saturate(distance / fade));\n"
"  float2 source = pixel - 2.0 * distance * normal;\n"
"  static const float2 offsets[5] = { float2(0,0), float2(-1,0), float2(1,0), float2(0,-1), float2(0,1) };\n"
"  static const float weights[5] = { 0.40, 0.15, 0.15, 0.15, 0.15 };\n"
"  float3 reflected = 0.0; float taps = 0.0;\n"
"  [unroll] for (uint k = 0; k < 5; ++k) {\n"
"    float2 samplePx = source + offsets[k] * blurRadius * 0.5;\n"
"    float sampleAlong = dot(samplePx - plane.xy, tangent);\n"
"    float sampleSide = dot(samplePx - plane.xy, normal);\n"
"    if (sampleAlong < 0.0 || sampleAlong > edgeLength || sampleSide > 0.0 ||\n"
"        samplePx.x < 0.0 || samplePx.y < 0.0 || samplePx.x >= (float)w || samplePx.y >= (float)h) continue;\n"
"    int3 rq = int3(clamp((int)samplePx.x, 0, (int)w - 1), clamp((int)samplePx.y, 0, (int)h - 1), 0);\n"
"    float4 rs = Scene.Load(rq); float3 rc = rs.rgb;\n"
"    if (lightingEnabled > 0.5) { float3 ru = Unlit.Load(rq).rgb; rc = (rs.rgb - ru) * Light.Load(rq).rgb + ru; }\n"
"    reflected += rc * weights[k]; taps += weights[k]; }\n"
"  return taps > 0.0 ? lerp(base, reflected / taps * tint, amount) : base; }\n"
"float4 PSComposite(V i) : SV_Target {\n"
"  int2 p = int2(i.p.xy); int3 q = int3(p, 0); float4 s = Scene.Load(q);\n"
"  float3 srgb = s.rgb;\n"
"  float3 u = (lightingEnabled > 0.5) ? Unlit.Load(q).rgb : 0.0;\n"
"  float3 lt = (lightingEnabled > 0.5) ? Light.Load(q).rgb : 1.0;\n"
"  float3 base;\n"
"  if (linearSpace > 0.5) {\n"
"    float3 sL = SrgbToLin(srgb);\n"
"    float3 uL = SrgbToLin(u);\n"
"    base = (lightingEnabled > 0.5) ? (max(sL - uL, 0.0) * lt + uL) : sL;\n"
"  } else {\n"
"    base = (lightingEnabled > 0.5) ? ((srgb - u) * lt + u) : srgb;\n"
"  }\n"
"  uint w, h; Scene.GetDimensions(w, h);\n"
"  if (reflectionEnabled > 0.5) {\n"
"    base = ReflectAt(base, i.p.xy, float4(0.0, planeY, (float)w, (float)h),\n"
"                     float4(0.0, planeY, (float)w, planeY), max((float)h - planeY, 0.0),\n"
"                     opacity, fadeDistance, blur, float3(tintR,tintG,tintB)); }\n"
"  [loop] for (uint j = 0; j < (uint)reflectionCount; ++j) {\n"
"    ReflectionSurface r = Reflections[j];\n"
"    base = ReflectAt(base, i.p.xy, r.rect, r.plane, r.params.w, r.params.x, r.params.y, r.params.z, r.tint.rgb); }\n"
"  if (bloomEnabled > 0.5) {\n"
"    float2 uv = i.p.xy / float2(max(w, 1u), max(h, 1u));\n"
"    base += Bloom.SampleLevel(LinearClamp, uv, 0.0).rgb * (bloomIntensity * 0.60); }\n"
"  float exposure = tonemapExposure > 0.0001 ? tonemapExposure : 1.0;\n"
"  if (tonemapMode > 0.5 || abs(exposure - 1.0) > 0.0001) {\n"
"    base = max(base, 0.0) * exposure;\n"
"    if (tonemapMode > 1.5) {\n"
"      base = (base * (2.51 * base + 0.03)) / (base * (2.43 * base + 0.59) + 0.14); }\n"
"    else if (tonemapMode > 0.5) {\n"
"      base = base / (1.0 + base); } }\n"
"  if (linearSpace > 0.5) base = LinToSrgb(base);\n"
"  return float4(saturate(base), s.a); }\n";

static const char HLSL_BLOOM[] =
"Texture2D<float4> Scene : register(t0);\n"
"Texture2D<float4> Light : register(t1);\n"
"Texture2D<float4> Unlit : register(t2);\n"
"SamplerState LinearClamp : register(s0);\n"
"cbuffer B : register(b0) { float4 p; };\n"
"struct V { float4 pos : SV_Position; float2 uv : TEXCOORD0; };\n"
"V VSBloom(uint id : SV_VertexID) {\n"
"  V o; float2 uv = float2((id << 1) & 2, id & 2);\n"
"  o.pos = float4(uv * float2(2, -2) + float2(-1, 1), 0, 1); o.uv = uv; return o; }\n"
"float3 EvalHdr(int2 px, int2 sz) {\n"
"  int3 q = int3(clamp(px, int2(0, 0), sz - 1), 0);\n"
"  float4 s = Scene.Load(q);\n"
"  float3 sr = (p.w > 0.5) ? pow(max(s.rgb, 0.0), 2.2) : s.rgb;\n"
"  if (p.x > 0.5) {\n"
"    float3 u = Unlit.Load(q).rgb;\n"
"    float3 ur = (p.w > 0.5) ? pow(max(u, 0.0), 2.2) : u;\n"
"    return max(sr - ur, 0.0) * Light.Load(q).rgb + ur; }\n"
"  return sr; }\n"
"float4 PSBloomPrefilter(V i) : SV_Target {\n"
"  uint w, h; Scene.GetDimensions(w, h); int2 sz = int2(max(w, 1u), max(h, 1u));\n"
"  int2 px = int2(i.pos.xy) * 2;\n"
"  float3 hdr = 0.25 * (EvalHdr(px, sz) + EvalHdr(px + int2(1, 0), sz) +\n"
"                       EvalHdr(px + int2(0, 1), sz) + EvalHdr(px + int2(1, 1), sz));\n"
"  float br = max(hdr.r, max(hdr.g, hdr.b));\n"
"  float knee = p.y * p.z + 0.00001;\n"
"  float soft = clamp(br - p.y + knee, 0.0, 2.0 * knee);\n"
"  soft = soft * soft / (4.0 * knee);\n"
"  float wgt = max(max(soft, br - p.y) / max(br, 0.00001), 0.0);\n"
"  return float4(hdr * wgt, 1.0); }\n"
"float4 PSBloomDown(V i) : SV_Target {\n"
"  float2 d = p.xy; float2 uv = i.uv;\n"
"  float3 a = Scene.SampleLevel(LinearClamp, uv + float2(-2, -2) * d, 0.0).rgb;\n"
"  float3 b = Scene.SampleLevel(LinearClamp, uv + float2( 0, -2) * d, 0.0).rgb;\n"
"  float3 c = Scene.SampleLevel(LinearClamp, uv + float2( 2, -2) * d, 0.0).rgb;\n"
"  float3 d0= Scene.SampleLevel(LinearClamp, uv + float2(-1, -1) * d, 0.0).rgb;\n"
"  float3 e = Scene.SampleLevel(LinearClamp, uv + float2( 1, -1) * d, 0.0).rgb;\n"
"  float3 f = Scene.SampleLevel(LinearClamp, uv + float2(-2,  0) * d, 0.0).rgb;\n"
"  float3 g = Scene.SampleLevel(LinearClamp, uv, 0.0).rgb;\n"
"  float3 h = Scene.SampleLevel(LinearClamp, uv + float2( 2,  0) * d, 0.0).rgb;\n"
"  float3 j = Scene.SampleLevel(LinearClamp, uv + float2(-1,  1) * d, 0.0).rgb;\n"
"  float3 k = Scene.SampleLevel(LinearClamp, uv + float2( 1,  1) * d, 0.0).rgb;\n"
"  float3 l = Scene.SampleLevel(LinearClamp, uv + float2(-2,  2) * d, 0.0).rgb;\n"
"  float3 m = Scene.SampleLevel(LinearClamp, uv + float2( 0,  2) * d, 0.0).rgb;\n"
"  float3 n = Scene.SampleLevel(LinearClamp, uv + float2( 2,  2) * d, 0.0).rgb;\n"
"  float3 col = (d0 + e + j + k) * 0.125 + (a + b + f + g) * 0.03125 +\n"
"               (b + c + g + h) * 0.03125 + (f + g + m + l) * 0.03125 +\n"
"               (g + h + n + m) * 0.03125;\n"
"  return float4(col, 1.0); }\n"
"float4 PSBloomUp(V i) : SV_Target {\n"
"  float2 d = p.xy * max(p.z, 0.1); float2 uv = i.uv;\n"
"  float3 s = Scene.SampleLevel(LinearClamp, uv + float2(-d.x, -d.y), 0.0).rgb * 1.0 +\n"
"             Scene.SampleLevel(LinearClamp, uv + float2( 0.0, -d.y), 0.0).rgb * 2.0 +\n"
"             Scene.SampleLevel(LinearClamp, uv + float2( d.x, -d.y), 0.0).rgb * 1.0 +\n"
"             Scene.SampleLevel(LinearClamp, uv + float2(-d.x,  0.0), 0.0).rgb * 2.0 +\n"
"             Scene.SampleLevel(LinearClamp, uv, 0.0).rgb * 4.0 +\n"
"             Scene.SampleLevel(LinearClamp, uv + float2( d.x,  0.0), 0.0).rgb * 2.0 +\n"
"             Scene.SampleLevel(LinearClamp, uv + float2(-d.x,  d.y), 0.0).rgb * 1.0 +\n"
"             Scene.SampleLevel(LinearClamp, uv + float2( 0.0,  d.y), 0.0).rgb * 2.0 +\n"
"             Scene.SampleLevel(LinearClamp, uv + float2( d.x,  d.y), 0.0).rgb * 1.0;\n"
"  return float4(s * (1.0 / 16.0), 1.0); }\n";

static HRESULT CompileLightShader(const char *src, size_t bytes, const char *entry,
                                  const char *target, ID3DBlob **out)
{
    ID3DBlob *errors = NULL;
    HRESULT hr = PbeD3DCompile(src, bytes, NULL, NULL, NULL, entry, target,
                            D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, out, &errors);
    if (errors) ID3D10Blob_Release(errors);
    return hr;
}

static HRESULT CreateLightRoot(DX *d, const D3D12_ROOT_SIGNATURE_DESC *rs,
                               ID3D12RootSignature **root)
{
    ID3DBlob *signature = NULL, *errors = NULL;
    HRESULT hr = D3D12SerializeRootSignature(rs, D3D_ROOT_SIGNATURE_VERSION_1,
                                             &signature, &errors);
    if (errors) ID3D10Blob_Release(errors);
    if (FAILED(hr)) return hr;
    hr = ID3D12Device_CreateRootSignature(d->device, 0,
        ID3D10Blob_GetBufferPointer(signature), ID3D10Blob_GetBufferSize(signature),
        &IID_ID3D12RootSignature, (void **)root);
    ID3D10Blob_Release(signature);
    return hr;
}

/* Root signature, PSO e heap dei descrittori: creati una volta alla prima
   attivazione e pubblicati solo se tutto riesce. Indipendenti dalla dimensione. */
static HRESULT CreateLightPipelines(DX *d)
{
    HRESULT hr;
    ID3DBlob *lvs = NULL, *lps = NULL, *cvs = NULL, *cps = NULL;
    ID3D12RootSignature *light_root = NULL, *comp_root = NULL;
    ID3D12PipelineState *light_pso = NULL, *comp_pso = NULL;
    ID3D12DescriptorHeap *rtv_heap = NULL, *srv_heap = NULL;
    D3D12_ROOT_PARAMETER lp[7];
    D3D12_ROOT_PARAMETER cp[3];
    D3D12_DESCRIPTOR_RANGE range;
    D3D12_DESCRIPTOR_RANGE normal_range;
    D3D12_ROOT_SIGNATURE_DESC rs;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso;
    D3D12_DESCRIPTOR_HEAP_DESC hd;
    D3D12_FEATURE_DATA_FORMAT_SUPPORT normal_format_support;

    memset(&normal_format_support, 0, sizeof(normal_format_support));
    normal_format_support.Format = DXGI_FORMAT_R8G8B8A8_SNORM;
    d->light_normal_format = DXGI_FORMAT_R16G16B16A16_FLOAT;
    if (SUCCEEDED(ID3D12Device_CheckFeatureSupport(d->device,
            D3D12_FEATURE_FORMAT_SUPPORT, &normal_format_support,
            sizeof(normal_format_support))) &&
        (normal_format_support.Support1 & D3D12_FORMAT_SUPPORT1_RENDER_TARGET) &&
        (normal_format_support.Support1 & D3D12_FORMAT_SUPPORT1_TEXTURE2D) &&
        (normal_format_support.Support1 & D3D12_FORMAT_SUPPORT1_SHADER_SAMPLE) &&
        (normal_format_support.Support1 & D3D12_FORMAT_SUPPORT1_BLENDABLE))
        d->light_normal_format = DXGI_FORMAT_R8G8B8A8_SNORM;

    memset(lp, 0, sizeof(lp));
    lp[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
    lp[0].Constants.Num32BitValues = 8;
    lp[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
    lp[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
    lp[1].Descriptor.ShaderRegister = 0;
    lp[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
    lp[2].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
    lp[2].Descriptor.ShaderRegister = 1;
    lp[2].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
    lp[3].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
    lp[3].Descriptor.ShaderRegister = 2;
    lp[3].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
    lp[4].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
    lp[4].Descriptor.ShaderRegister = 3;
    lp[4].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
    lp[5].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
    lp[5].Constants.ShaderRegister = 1;
    lp[5].Constants.Num32BitValues = 5;
    lp[5].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
    memset(&normal_range, 0, sizeof(normal_range));
    normal_range.RangeType = D3D12_DESCRIPTOR_RANGE_TYPE_SRV;
    normal_range.NumDescriptors = 1;
    normal_range.BaseShaderRegister = 4;
    lp[6].ParameterType = D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
    lp[6].DescriptorTable.NumDescriptorRanges = 1;
    lp[6].DescriptorTable.pDescriptorRanges = &normal_range;
    lp[6].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
    memset(&rs, 0, sizeof(rs));
    rs.NumParameters = 7;
    rs.pParameters = lp;
    hr = CreateLightRoot(d, &rs, &light_root);
    if (FAILED(hr)) goto done;

    memset(&range, 0, sizeof(range));
    range.RangeType = D3D12_DESCRIPTOR_RANGE_TYPE_SRV;
    range.NumDescriptors = 4;
    range.BaseShaderRegister = 0;
    range.OffsetInDescriptorsFromTableStart = 0;
    memset(cp, 0, sizeof(cp));
    cp[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
    cp[0].Constants.ShaderRegister = 0;
    cp[0].Constants.Num32BitValues = 15;
    cp[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
    cp[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
    cp[1].DescriptorTable.NumDescriptorRanges = 1;
    cp[1].DescriptorTable.pDescriptorRanges = &range;
    cp[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
    cp[2].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
    cp[2].Descriptor.ShaderRegister = 4;
    cp[2].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
    D3D12_STATIC_SAMPLER_DESC comp_sampler;
    memset(&comp_sampler, 0, sizeof(comp_sampler));
    comp_sampler.Filter = D3D12_FILTER_MIN_MAG_MIP_LINEAR;
    comp_sampler.AddressU = comp_sampler.AddressV = comp_sampler.AddressW = D3D12_TEXTURE_ADDRESS_MODE_CLAMP;
    comp_sampler.ComparisonFunc = D3D12_COMPARISON_FUNC_ALWAYS;
    comp_sampler.MaxLOD = D3D12_FLOAT32_MAX;
    comp_sampler.ShaderRegister = 0;
    comp_sampler.ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
    memset(&rs, 0, sizeof(rs));
    rs.NumParameters = 3;
    rs.pParameters = cp;
    rs.NumStaticSamplers = 1;
    rs.pStaticSamplers = &comp_sampler;
    hr = CreateLightRoot(d, &rs, &comp_root);
    if (FAILED(hr)) goto done;

    hr = CompileLightShader(HLSL_POINT_LIGHT, sizeof(HLSL_POINT_LIGHT) - 1u,
                            "VSLight", "vs_5_0", &lvs);
    if (FAILED(hr)) goto done;
    hr = CompileLightShader(HLSL_POINT_LIGHT, sizeof(HLSL_POINT_LIGHT) - 1u,
                            "PSLight", "ps_5_0", &lps);
    if (FAILED(hr)) goto done;
    hr = CompileLightShader(HLSL_LIGHT_COMPOSITE, sizeof(HLSL_LIGHT_COMPOSITE) - 1u,
                            "VSComposite", "vs_5_0", &cvs);
    if (FAILED(hr)) goto done;
    hr = CompileLightShader(HLSL_LIGHT_COMPOSITE, sizeof(HLSL_LIGHT_COMPOSITE) - 1u,
                            "PSComposite", "ps_5_0", &cps);
    if (FAILED(hr)) goto done;

    /* Accumulo: somma additiva HDR, alpha del target luce non usato. */
    RectPsoCommon(&pso, light_root);
    pso.BlendState.RenderTarget[0].SrcBlend = D3D12_BLEND_ONE;
    pso.BlendState.RenderTarget[0].DestBlend = D3D12_BLEND_ONE;
    pso.BlendState.RenderTarget[0].SrcBlendAlpha = D3D12_BLEND_ZERO;
    pso.BlendState.RenderTarget[0].DestBlendAlpha = D3D12_BLEND_ONE;
    pso.BlendState.RenderTarget[0].RenderTargetWriteMask =
        D3D12_COLOR_WRITE_ENABLE_RED | D3D12_COLOR_WRITE_ENABLE_GREEN |
        D3D12_COLOR_WRITE_ENABLE_BLUE;
    pso.RTVFormats[0] = DXGI_FORMAT_R16G16B16A16_FLOAT;
    pso.PrimitiveTopologyType = D3D12_PRIMITIVE_TOPOLOGY_TYPE_TRIANGLE;
    pso.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(lvs);
    pso.VS.BytecodeLength = ID3D10Blob_GetBufferSize(lvs);
    pso.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(lps);
    pso.PS.BytecodeLength = ID3D10Blob_GetBufferSize(lps);
    hr = ID3D12Device_CreateGraphicsPipelineState(d->device, &pso,
        &IID_ID3D12PipelineState, (void **)&light_pso);
    if (FAILED(hr)) goto done;

    /* Composizione: sovrascrive ogni pixel del backbuffer (nessun blending). */
    RectPsoCommon(&pso, comp_root);
    pso.BlendState.RenderTarget[0].BlendEnable = FALSE;
    pso.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(cvs);
    pso.VS.BytecodeLength = ID3D10Blob_GetBufferSize(cvs);
    pso.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(cps);
    pso.PS.BytecodeLength = ID3D10Blob_GetBufferSize(cps);
    hr = ID3D12Device_CreateGraphicsPipelineState(d->device, &pso,
        &IID_ID3D12PipelineState, (void **)&comp_pso);
    if (FAILED(hr)) goto done;

    memset(&hd, 0, sizeof(hd));
    hd.Type = D3D12_DESCRIPTOR_HEAP_TYPE_RTV;
    hd.NumDescriptors = 4;
    hr = ID3D12Device_CreateDescriptorHeap(d->device, &hd,
        &IID_ID3D12DescriptorHeap, (void **)&rtv_heap);
    if (FAILED(hr)) goto done;
    memset(&hd, 0, sizeof(hd));
    hd.Type = D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV;
    hd.NumDescriptors = 5;
    hd.Flags = D3D12_DESCRIPTOR_HEAP_FLAG_SHADER_VISIBLE;
    hr = ID3D12Device_CreateDescriptorHeap(d->device, &hd,
        &IID_ID3D12DescriptorHeap, (void **)&srv_heap);
    if (FAILED(hr)) goto done;

    d->light_root = light_root; light_root = NULL;
    d->light_pipeline = light_pso; light_pso = NULL;
    d->light_comp_root = comp_root; comp_root = NULL;
    d->light_comp_pipeline = comp_pso; comp_pso = NULL;
    d->light_rtv_heap = rtv_heap; rtv_heap = NULL;
    d->light_srv_heap = srv_heap; srv_heap = NULL;
done:
    if (srv_heap) ID3D12DescriptorHeap_Release(srv_heap);
    if (rtv_heap) ID3D12DescriptorHeap_Release(rtv_heap);
    if (comp_pso) ID3D12PipelineState_Release(comp_pso);
    if (light_pso) ID3D12PipelineState_Release(light_pso);
    if (comp_root) ID3D12RootSignature_Release(comp_root);
    if (light_root) ID3D12RootSignature_Release(light_root);
    if (cps) ID3D10Blob_Release(cps);
    if (cvs) ID3D10Blob_Release(cvs);
    if (lps) ID3D10Blob_Release(lps);
    if (lvs) ID3D10Blob_Release(lvs);
    return hr;
}

/* Chiamata solo dopo WaitAll (resize, chiusura): la GPU non li usa piu'. */
static void ReleaseLightTargets(DX *d)
{
    if (d->light_unlit_rt) ID3D12Resource_Release(d->light_unlit_rt);
    d->light_unlit_rt = NULL;
    if (d->light_normal_rt) ID3D12Resource_Release(d->light_normal_rt);
    d->light_normal_rt = NULL;
    if (d->light_scene_rt) ID3D12Resource_Release(d->light_scene_rt);
    if (d->light_accum_rt) ID3D12Resource_Release(d->light_accum_rt);
    d->light_scene_rt = NULL;
    d->light_accum_rt = NULL;
    d->light_target_w = d->light_target_h = 0u;
}

static HRESULT CreateLightTexture(DX *d, DXGI_FORMAT format, ID3D12Resource **out)
{
    D3D12_HEAP_PROPERTIES hp;
    D3D12_RESOURCE_DESC rd;
    memset(&hp, 0, sizeof(hp));
    memset(&rd, 0, sizeof(rd));
    hp.Type = D3D12_HEAP_TYPE_DEFAULT;
    hp.CreationNodeMask = 1;
    hp.VisibleNodeMask = 1;
    rd.Dimension = D3D12_RESOURCE_DIMENSION_TEXTURE2D;
    rd.Width = d->width;
    rd.Height = d->height;
    rd.DepthOrArraySize = 1;
    rd.MipLevels = 1;
    rd.Format = format;
    rd.SampleDesc.Count = 1;
    rd.Layout = D3D12_TEXTURE_LAYOUT_UNKNOWN;
    rd.Flags = D3D12_RESOURCE_FLAG_ALLOW_RENDER_TARGET;
    /* Stato di riposo fra i frame: shader resource. Ogni frame lo riporta qui. */
    return ID3D12Device_CreateCommittedResource(d->device, &hp, D3D12_HEAP_FLAG_NONE,
        &rd, D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE, NULL,
        &IID_ID3D12Resource, (void **)out);
}

static HRESULT DropLightNormalTarget(DX *d)
{
    UINT srv_step;
    D3D12_CPU_DESCRIPTOR_HANDLE srv;
    if (!d || !d->light_normal_rt) return S_OK;
    if (!WaitAll(d)) {
        HRESULT e = GetLastHRESULT(d);
        return FAILED(e) ? e : E_FAIL;
    }
    ID3D12Resource_Release(d->light_normal_rt);
    d->light_normal_rt = NULL;
    if (d->light_srv_heap && d->light_scene_rt) {
        srv_step = ID3D12Device_GetDescriptorHandleIncrementSize(d->device,
            D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV);
        srv = ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->light_srv_heap);
        srv.ptr += 4u * srv_step;
        ID3D12Device_CreateShaderResourceView(d->device, d->light_scene_rt, NULL, srv);
    }
    return S_OK;
}

/* Scena + UNLIT + luce: 16 byte/pixel. Il buffer normale esiste solo mentre
   almeno uno Sprite visibile usa una normal map. */
static HRESULT EnsureLightTargets(DX *d, int need_normals)
{
    ID3D12Resource *scene = NULL, *accum = NULL, *unlit = NULL, *normal = NULL;
    D3D12_CPU_DESCRIPTOR_HANDLE rtv, srv;
    HRESULT hr;
    UINT rtv_step, srv_step;
    if (!d->light_pipeline || !d->width || !d->height) return S_OK;
    if (d->light_scene_rt && d->light_target_w == d->width &&
        d->light_target_h == d->height) {
        if (need_normals && !d->light_normal_rt) {
            hr = CreateLightTexture(d, d->light_normal_format, &normal);
            if (FAILED(hr)) return hr;
            rtv_step = ID3D12Device_GetDescriptorHandleIncrementSize(d->device,
                D3D12_DESCRIPTOR_HEAP_TYPE_RTV);
            srv_step = ID3D12Device_GetDescriptorHandleIncrementSize(d->device,
                D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV);
            rtv = ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->light_rtv_heap);
            rtv.ptr += 2u * rtv_step;
            ID3D12Device_CreateRenderTargetView(d->device, normal, NULL, rtv);
            srv = ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->light_srv_heap);
            srv.ptr += 4u * srv_step;
            ID3D12Device_CreateShaderResourceView(d->device, normal, NULL, srv);
            d->light_normal_rt = normal;
        } else if (!need_normals && d->light_normal_rt) {
            return DropLightNormalTarget(d);
        }
        return S_OK;
    }
    if (d->light_scene_rt) {
        if (!WaitAll(d)) {
            HRESULT e = GetLastHRESULT(d);
            return FAILED(e) ? e : E_FAIL;
        }
        ReleaseLightTargets(d);
    }
    hr = CreateLightTexture(d, DXGI_FORMAT_R8G8B8A8_UNORM, &scene);
    if (FAILED(hr)) return hr;
    hr = CreateLightTexture(d, DXGI_FORMAT_R16G16B16A16_FLOAT, &accum);
    if (FAILED(hr)) { ID3D12Resource_Release(scene); return hr; }
    hr = CreateLightTexture(d, DXGI_FORMAT_R8G8B8A8_UNORM, &unlit);
    if (FAILED(hr)) { ID3D12Resource_Release(scene); ID3D12Resource_Release(accum); return hr; }
    if (need_normals) {
        hr = CreateLightTexture(d, d->light_normal_format, &normal);
        if (FAILED(hr)) { ID3D12Resource_Release(scene); ID3D12Resource_Release(accum); ID3D12Resource_Release(unlit); return hr; }
    }
    rtv_step = ID3D12Device_GetDescriptorHandleIncrementSize(d->device,
        D3D12_DESCRIPTOR_HEAP_TYPE_RTV);
    srv_step = ID3D12Device_GetDescriptorHandleIncrementSize(d->device,
        D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV);
    rtv = ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->light_rtv_heap);
    srv = ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->light_srv_heap);
    ID3D12Device_CreateRenderTargetView(d->device, scene, NULL, rtv);
    rtv.ptr += rtv_step;
    ID3D12Device_CreateRenderTargetView(d->device, unlit, NULL, rtv);
    rtv.ptr += rtv_step;
    if (normal) ID3D12Device_CreateRenderTargetView(d->device, normal, NULL, rtv);
    rtv.ptr += rtv_step;
    ID3D12Device_CreateRenderTargetView(d->device, accum, NULL, rtv);
    ID3D12Device_CreateShaderResourceView(d->device, scene, NULL, srv);
    srv.ptr += srv_step;
    ID3D12Device_CreateShaderResourceView(d->device, accum, NULL, srv);
    srv.ptr += srv_step;
    ID3D12Device_CreateShaderResourceView(d->device, unlit, NULL, srv);
    srv.ptr += srv_step;
    ID3D12Device_CreateShaderResourceView(d->device,
        d->bloom_mips[0] ? d->bloom_mips[0] : scene, NULL, srv);
    srv.ptr += srv_step;
    ID3D12Device_CreateShaderResourceView(d->device, normal ? normal : scene, NULL, srv);
    if (d->bloom_srv_heap) {
        D3D12_CPU_DESCRIPTOR_HANDLE bsrv =
            ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->bloom_srv_heap);
        ID3D12Device_CreateShaderResourceView(d->device, scene, NULL, bsrv);
        bsrv.ptr += srv_step;
        ID3D12Device_CreateShaderResourceView(d->device, accum, NULL, bsrv);
        bsrv.ptr += srv_step;
        ID3D12Device_CreateShaderResourceView(d->device, unlit, NULL, bsrv);
    }
    d->light_unlit_rt = unlit;
    d->light_normal_rt = normal;
    d->light_scene_rt = scene;
    d->light_accum_rt = accum;
    d->light_target_w = d->width;
    d->light_target_h = d->height;
    return S_OK;
}

static void ReleaseBloomTargets(DX *d)
{
    for (UINT i = 0; i < 4u; ++i) {
        if (d->bloom_mips[i]) ID3D12Resource_Release(d->bloom_mips[i]);
        d->bloom_mips[i] = NULL;
        d->bloom_w[i] = d->bloom_h[i] = 0u;
    }
    d->bloom_target_w = d->bloom_target_h = 0u;
    if (d->light_srv_heap && d->light_scene_rt) {
        UINT srv_step = ID3D12Device_GetDescriptorHandleIncrementSize(d->device,
            D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV);
        D3D12_CPU_DESCRIPTOR_HANDLE srv =
            ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->light_srv_heap);
        srv.ptr += 3u * srv_step;
        ID3D12Device_CreateShaderResourceView(d->device, d->light_scene_rt, NULL, srv);
    }
}

static HRESULT CreateBloomTexture(DX *d, UINT w, UINT h, ID3D12Resource **out)
{
    D3D12_HEAP_PROPERTIES hp;
    D3D12_RESOURCE_DESC rd;
    memset(&hp, 0, sizeof(hp));
    memset(&rd, 0, sizeof(rd));
    hp.Type = D3D12_HEAP_TYPE_DEFAULT;
    hp.CreationNodeMask = 1;
    hp.VisibleNodeMask = 1;
    rd.Dimension = D3D12_RESOURCE_DIMENSION_TEXTURE2D;
    rd.Width = w;
    rd.Height = h;
    rd.DepthOrArraySize = 1;
    rd.MipLevels = 1;
    rd.Format = DXGI_FORMAT_R16G16B16A16_FLOAT;
    rd.SampleDesc.Count = 1;
    rd.Layout = D3D12_TEXTURE_LAYOUT_UNKNOWN;
    rd.Flags = D3D12_RESOURCE_FLAG_ALLOW_RENDER_TARGET;
    return ID3D12Device_CreateCommittedResource(d->device, &hp, D3D12_HEAP_FLAG_NONE,
        &rd, D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE, NULL,
        &IID_ID3D12Resource, (void **)out);
}

static HRESULT CreateBloomPipelines(DX *d)
{
    HRESULT hr;
    ID3DBlob *vs = NULL, *pf = NULL, *dn = NULL, *up = NULL;
    ID3D12RootSignature *pf_root = NULL, *st_root = NULL;
    ID3D12PipelineState *pf_pso = NULL, *dn_pso = NULL, *up_pso = NULL;
    ID3D12DescriptorHeap *rtv_heap = NULL, *srv_heap = NULL;
    D3D12_ROOT_PARAMETER p[2];
    D3D12_DESCRIPTOR_RANGE rng;
    D3D12_STATIC_SAMPLER_DESC smp;
    D3D12_ROOT_SIGNATURE_DESC rs;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso;
    D3D12_DESCRIPTOR_HEAP_DESC hd;

    if (d->bloom_prefilter_pso) return S_OK;
    memset(&smp, 0, sizeof(smp));
    smp.Filter = D3D12_FILTER_MIN_MAG_MIP_LINEAR;
    smp.AddressU = smp.AddressV = smp.AddressW = D3D12_TEXTURE_ADDRESS_MODE_CLAMP;
    smp.ComparisonFunc = D3D12_COMPARISON_FUNC_ALWAYS;
    smp.MaxLOD = D3D12_FLOAT32_MAX;
    smp.ShaderRegister = 0;
    smp.ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;

    memset(&rng, 0, sizeof(rng));
    rng.RangeType = D3D12_DESCRIPTOR_RANGE_TYPE_SRV;
    rng.NumDescriptors = 3;
    rng.BaseShaderRegister = 0;
    memset(p, 0, sizeof(p));
    p[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
    p[0].Constants.Num32BitValues = 4;
    p[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
    p[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;
    p[1].DescriptorTable.NumDescriptorRanges = 1;
    p[1].DescriptorTable.pDescriptorRanges = &rng;
    p[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL;
    memset(&rs, 0, sizeof(rs));
    rs.NumParameters = 2; rs.pParameters = p;
    rs.NumStaticSamplers = 1; rs.pStaticSamplers = &smp;
    hr = CreateLightRoot(d, &rs, &pf_root);
    if (FAILED(hr)) goto done;

    rng.NumDescriptors = 1;
    hr = CreateLightRoot(d, &rs, &st_root);
    if (FAILED(hr)) goto done;

    hr = CompileLightShader(HLSL_BLOOM, sizeof(HLSL_BLOOM) - 1u, "VSBloom", "vs_5_0", &vs);
    if (FAILED(hr)) goto done;
    hr = CompileLightShader(HLSL_BLOOM, sizeof(HLSL_BLOOM) - 1u, "PSBloomPrefilter", "ps_5_0", &pf);
    if (FAILED(hr)) goto done;
    hr = CompileLightShader(HLSL_BLOOM, sizeof(HLSL_BLOOM) - 1u, "PSBloomDown", "ps_5_0", &dn);
    if (FAILED(hr)) goto done;
    hr = CompileLightShader(HLSL_BLOOM, sizeof(HLSL_BLOOM) - 1u, "PSBloomUp", "ps_5_0", &up);
    if (FAILED(hr)) goto done;

    RectPsoCommon(&pso, pf_root);
    pso.BlendState.RenderTarget[0].BlendEnable = FALSE;
    pso.RTVFormats[0] = DXGI_FORMAT_R16G16B16A16_FLOAT;
    pso.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
    pso.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
    pso.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(pf);
    pso.PS.BytecodeLength = ID3D10Blob_GetBufferSize(pf);
    hr = ID3D12Device_CreateGraphicsPipelineState(d->device, &pso,
        &IID_ID3D12PipelineState, (void **)&pf_pso);
    if (FAILED(hr)) goto done;

    pso.pRootSignature = st_root;
    pso.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(dn);
    pso.PS.BytecodeLength = ID3D10Blob_GetBufferSize(dn);
    hr = ID3D12Device_CreateGraphicsPipelineState(d->device, &pso,
        &IID_ID3D12PipelineState, (void **)&dn_pso);
    if (FAILED(hr)) goto done;

    pso.BlendState.RenderTarget[0].BlendEnable = TRUE;
    pso.BlendState.RenderTarget[0].SrcBlend = D3D12_BLEND_ONE;
    pso.BlendState.RenderTarget[0].DestBlend = D3D12_BLEND_ONE;
    pso.BlendState.RenderTarget[0].SrcBlendAlpha = D3D12_BLEND_ONE;
    pso.BlendState.RenderTarget[0].DestBlendAlpha = D3D12_BLEND_ONE;
    pso.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(up);
    pso.PS.BytecodeLength = ID3D10Blob_GetBufferSize(up);
    hr = ID3D12Device_CreateGraphicsPipelineState(d->device, &pso,
        &IID_ID3D12PipelineState, (void **)&up_pso);
    if (FAILED(hr)) goto done;

    memset(&hd, 0, sizeof(hd));
    hd.Type = D3D12_DESCRIPTOR_HEAP_TYPE_RTV;
    hd.NumDescriptors = 4;
    hr = ID3D12Device_CreateDescriptorHeap(d->device, &hd,
        &IID_ID3D12DescriptorHeap, (void **)&rtv_heap);
    if (FAILED(hr)) goto done;
    memset(&hd, 0, sizeof(hd));
    hd.Type = D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV;
    hd.NumDescriptors = 7;
    hd.Flags = D3D12_DESCRIPTOR_HEAP_FLAG_SHADER_VISIBLE;
    hr = ID3D12Device_CreateDescriptorHeap(d->device, &hd,
        &IID_ID3D12DescriptorHeap, (void **)&srv_heap);
    if (FAILED(hr)) goto done;

    d->bloom_prefilter_root = pf_root; pf_root = NULL;
    d->bloom_step_root = st_root; st_root = NULL;
    d->bloom_prefilter_pso = pf_pso; pf_pso = NULL;
    d->bloom_down_pso = dn_pso; dn_pso = NULL;
    d->bloom_up_pso = up_pso; up_pso = NULL;
    d->bloom_rtv_heap = rtv_heap; rtv_heap = NULL;
    d->bloom_srv_heap = srv_heap; srv_heap = NULL;
done:
    if (srv_heap) ID3D12DescriptorHeap_Release(srv_heap);
    if (rtv_heap) ID3D12DescriptorHeap_Release(rtv_heap);
    if (up_pso) ID3D12PipelineState_Release(up_pso);
    if (dn_pso) ID3D12PipelineState_Release(dn_pso);
    if (pf_pso) ID3D12PipelineState_Release(pf_pso);
    if (st_root) ID3D12RootSignature_Release(st_root);
    if (pf_root) ID3D12RootSignature_Release(pf_root);
    if (up) ID3D10Blob_Release(up);
    if (dn) ID3D10Blob_Release(dn);
    if (pf) ID3D10Blob_Release(pf);
    if (vs) ID3D10Blob_Release(vs);
    return hr;
}

static HRESULT EnsureBloomTargets(DX *d)
{
    UINT rtv_step, srv_step;
    D3D12_CPU_DESCRIPTOR_HANDLE rtv, srv;
    HRESULT hr;
    if (!d->bloom_prefilter_pso || !d->width || !d->height) return S_OK;
    if (d->bloom_mips[0] && d->bloom_target_w == d->width && d->bloom_target_h == d->height)
        return S_OK;
    if (d->bloom_mips[0]) {
        if (!WaitAll(d)) {
            HRESULT e = GetLastHRESULT(d);
            return FAILED(e) ? e : E_FAIL;
        }
        ReleaseBloomTargets(d);
    }
    UINT w = d->width / 2u, h = d->height / 2u;
    if (w < 1u) w = 1u;
    if (h < 1u) h = 1u;
    rtv_step = ID3D12Device_GetDescriptorHandleIncrementSize(d->device, D3D12_DESCRIPTOR_HEAP_TYPE_RTV);
    srv_step = ID3D12Device_GetDescriptorHandleIncrementSize(d->device, D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV);
    rtv = ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->bloom_rtv_heap);
    srv = ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->bloom_srv_heap);
    if (d->light_scene_rt && d->light_accum_rt && d->light_unlit_rt) {
        D3D12_CPU_DESCRIPTOR_HANDLE s0 = srv;
        ID3D12Device_CreateShaderResourceView(d->device, d->light_scene_rt, NULL, s0); s0.ptr += srv_step;
        ID3D12Device_CreateShaderResourceView(d->device, d->light_accum_rt, NULL, s0); s0.ptr += srv_step;
        ID3D12Device_CreateShaderResourceView(d->device, d->light_unlit_rt, NULL, s0);
    }
    srv.ptr += 3u * srv_step;
    for (UINT i = 0; i < 4u; ++i) {
        hr = CreateBloomTexture(d, w, h, &d->bloom_mips[i]);
        if (FAILED(hr)) { ReleaseBloomTargets(d); return hr; }
        d->bloom_w[i] = w;
        d->bloom_h[i] = h;
        ID3D12Device_CreateRenderTargetView(d->device, d->bloom_mips[i], NULL, rtv);
        ID3D12Device_CreateShaderResourceView(d->device, d->bloom_mips[i], NULL, srv);
        rtv.ptr += rtv_step;
        srv.ptr += srv_step;
        w = w > 1u ? w / 2u : 1u;
        h = h > 1u ? h / 2u : 1u;
    }
    if (d->light_srv_heap) {
        D3D12_CPU_DESCRIPTOR_HANDLE lsrv =
            ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->light_srv_heap);
        lsrv.ptr += 3u * srv_step;
        ID3D12Device_CreateShaderResourceView(d->device, d->bloom_mips[0], NULL, lsrv);
    }
    d->bloom_target_w = d->width;
    d->bloom_target_h = d->height;
    return S_OK;
}

static void RecordBloomPasses(DX *d, FrameResources *f)
{
    ID3D12GraphicsCommandList *list = f->list;
    UINT rtv_step = ID3D12Device_GetDescriptorHandleIncrementSize(d->device, D3D12_DESCRIPTOR_HEAP_TYPE_RTV);
    UINT srv_step = ID3D12Device_GetDescriptorHandleIncrementSize(d->device, D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV);
    D3D12_CPU_DESCRIPTOR_HANDLE rtv0 = ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->bloom_rtv_heap);
    D3D12_GPU_DESCRIPTOR_HANDLE srv0 = ID3D12DescriptorHeap_GetGPUDescriptorHandleForHeapStart(d->bloom_srv_heap);
    D3D12_RESOURCE_BARRIER b[2];
    D3D12_VIEWPORT vp;
    D3D12_RECT sc;
    memset(&vp, 0, sizeof(vp));
    vp.MaxDepth = 1.0f;
    memset(&sc, 0, sizeof(sc));

    ID3D12GraphicsCommandList_SetDescriptorHeaps(list, 1, &d->bloom_srv_heap);
    ID3D12GraphicsCommandList_IASetPrimitiveTopology(list, D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
    ID3D12GraphicsCommandList_IASetVertexBuffers(list, 0, 0, NULL);

    /* 1. Prefilter: Scene/Light/Unlit -> mip[0] */
    memset(b, 0, sizeof(b));
    b[0].Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
    b[0].Transition.pResource = d->bloom_mips[0];
    b[0].Transition.Subresource = D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;
    b[0].Transition.StateBefore = D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE;
    b[0].Transition.StateAfter = D3D12_RESOURCE_STATE_RENDER_TARGET;
    ID3D12GraphicsCommandList_ResourceBarrier(list, 1, b);
    vp.Width = (float)d->bloom_w[0]; vp.Height = (float)d->bloom_h[0];
    sc.right = (LONG)d->bloom_w[0]; sc.bottom = (LONG)d->bloom_h[0];
    ID3D12GraphicsCommandList_RSSetViewports(list, 1, &vp);
    ID3D12GraphicsCommandList_RSSetScissorRects(list, 1, &sc);
    ID3D12GraphicsCommandList_OMSetRenderTargets(list, 1, &rtv0, FALSE, NULL);
    ID3D12GraphicsCommandList_SetGraphicsRootSignature(list, d->bloom_prefilter_root);
    ID3D12GraphicsCommandList_SetPipelineState(list, d->bloom_prefilter_pso);
    const float pf_c[4] = { d->lighting_enabled ? 1.0f : 0.0f, d->bloom_threshold, d->bloom_soft_knee, (d->color_space == PBE_COLORSPACE_LINEAR) ? 1.0f : 0.0f };
    ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 4, pf_c, 0);
    ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 1, srv0);
    ID3D12GraphicsCommandList_DrawInstanced(list, 3, 1, 0, 0);

    /* 2. Downsample chain: mip[k] -> mip[k+1] */
    ID3D12GraphicsCommandList_SetGraphicsRootSignature(list, d->bloom_step_root);
    ID3D12GraphicsCommandList_SetPipelineState(list, d->bloom_down_pso);
    for (UINT k = 0; k < 3u; ++k) {
        b[0].Transition.pResource = d->bloom_mips[k];
        b[0].Transition.StateBefore = D3D12_RESOURCE_STATE_RENDER_TARGET;
        b[0].Transition.StateAfter = D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE;
        b[1] = b[0];
        b[1].Transition.pResource = d->bloom_mips[k + 1u];
        b[1].Transition.StateBefore = D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE;
        b[1].Transition.StateAfter = D3D12_RESOURCE_STATE_RENDER_TARGET;
        ID3D12GraphicsCommandList_ResourceBarrier(list, 2, b);
        vp.Width = (float)d->bloom_w[k + 1u]; vp.Height = (float)d->bloom_h[k + 1u];
        sc.right = (LONG)d->bloom_w[k + 1u]; sc.bottom = (LONG)d->bloom_h[k + 1u];
        ID3D12GraphicsCommandList_RSSetViewports(list, 1, &vp);
        ID3D12GraphicsCommandList_RSSetScissorRects(list, 1, &sc);
        D3D12_CPU_DESCRIPTOR_HANDLE rtv_dst = rtv0; rtv_dst.ptr += (SIZE_T)(k + 1u) * rtv_step;
        D3D12_GPU_DESCRIPTOR_HANDLE srv_src = srv0; srv_src.ptr += (UINT64)(3u + k) * srv_step;
        ID3D12GraphicsCommandList_OMSetRenderTargets(list, 1, &rtv_dst, FALSE, NULL);
        const float dn_c[4] = { 1.0f / (float)d->bloom_w[k], 1.0f / (float)d->bloom_h[k], 0.0f, 0.0f };
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 4, dn_c, 0);
        ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 1, srv_src);
        ID3D12GraphicsCommandList_DrawInstanced(list, 3, 1, 0, 0);
    }

    /* 3. Additive tent upsample chain: mip[k+1] -> mip[k] */
    ID3D12GraphicsCommandList_SetPipelineState(list, d->bloom_up_pso);
    for (int k = 2; k >= 0; --k) {
        UINT uk = (UINT)k;
        b[0].Transition.pResource = d->bloom_mips[uk + 1u];
        b[0].Transition.StateBefore = D3D12_RESOURCE_STATE_RENDER_TARGET;
        b[0].Transition.StateAfter = D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE;
        b[1] = b[0];
        b[1].Transition.pResource = d->bloom_mips[uk];
        b[1].Transition.StateBefore = D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE;
        b[1].Transition.StateAfter = D3D12_RESOURCE_STATE_RENDER_TARGET;
        ID3D12GraphicsCommandList_ResourceBarrier(list, 2, b);
        vp.Width = (float)d->bloom_w[uk]; vp.Height = (float)d->bloom_h[uk];
        sc.right = (LONG)d->bloom_w[uk]; sc.bottom = (LONG)d->bloom_h[uk];
        ID3D12GraphicsCommandList_RSSetViewports(list, 1, &vp);
        ID3D12GraphicsCommandList_RSSetScissorRects(list, 1, &sc);
        D3D12_CPU_DESCRIPTOR_HANDLE rtv_dst = rtv0; rtv_dst.ptr += (SIZE_T)uk * rtv_step;
        D3D12_GPU_DESCRIPTOR_HANDLE srv_src = srv0; srv_src.ptr += (UINT64)(3u + uk + 1u) * srv_step;
        ID3D12GraphicsCommandList_OMSetRenderTargets(list, 1, &rtv_dst, FALSE, NULL);
        const float up_c[4] = { 1.0f / (float)d->bloom_w[uk + 1u], 1.0f / (float)d->bloom_h[uk + 1u], d->bloom_radius, 0.0f };
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 4, up_c, 0);
        ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 1, srv_src);
        ID3D12GraphicsCommandList_DrawInstanced(list, 3, 1, 0, 0);
    }

    b[0].Transition.pResource = d->bloom_mips[0];
    b[0].Transition.StateBefore = D3D12_RESOURCE_STATE_RENDER_TARGET;
    b[0].Transition.StateAfter = D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE;
    ID3D12GraphicsCommandList_ResourceBarrier(list, 1, b);
    ID3D12GraphicsCommandList_RSSetViewports(list, 1, &d->viewport);
    ID3D12GraphicsCommandList_RSSetScissorRects(list, 1, &d->scissor);
}

static int LightSnapshot(unsigned kind, const int32_t *ids, uint32_t count,
                         float *xywh, uint8_t *state)
{
    switch (kind) {
    case PBE_WORLD_RECT:   return PbeRectSnapshotBatch(ids, count, xywh, state);
    case PBE_WORLD_TEXT:   return PbeTextSnapshotBatch(ids, count, xywh, state);
    case PBE_WORLD_SPRITE: return PbeSpriteSnapshotBatch(ids, count, xywh, state);
    case PBE_WORLD_LINE:   return PbeLineSnapshotBatch(ids, count, xywh, state);
    default:               return PBE_ERR_INVALID_ARG;
    }
}

static uint64_t LightTargetGen(unsigned kind, int32_t id)
{
    return kind == PBE_WORLD_LINE ? PbeLineGetGeneration(id) : 0u;
}

static HRESULT EnsureSnapshotScratch(DX *d, UINT32 needed)
{
    UINT32 cap;
    PbeTrackedBounds **bounds;
    int32_t *ids;
    UINT32 *indices;
    float *xywh;
    uint8_t *state;
    float *rotation;
    if (needed <= d->snapshot_capacity) return S_OK;
    cap = NextPowerOfTwo(needed);
    if (!cap) return E_OUTOFMEMORY;
    bounds = (PbeTrackedBounds **)malloc((size_t)cap * sizeof(*bounds));
    ids = (int32_t *)malloc((size_t)cap * sizeof(*ids));
    indices = (UINT32 *)malloc((size_t)cap * sizeof(*indices));
    xywh = (float *)malloc((size_t)cap * 4u * sizeof(*xywh));
    state = (uint8_t *)malloc((size_t)cap * sizeof(*state));
    rotation = (float *)malloc((size_t)cap * sizeof(*rotation));
    if (!bounds || !ids || !indices || !xywh || !state || !rotation) {
        free(bounds); free(ids); free(indices); free(xywh); free(state); free(rotation);
        return E_OUTOFMEMORY;
    }
    free(d->tracked_bounds); free(d->snapshot_ids); free(d->snapshot_indices);
    free(d->snapshot_xywh); free(d->snapshot_state); free(d->snapshot_rotation);
    d->tracked_bounds = bounds;
    d->snapshot_ids = ids;
    d->snapshot_indices = indices;
    d->snapshot_xywh = xywh;
    d->snapshot_state = state;
    d->snapshot_rotation = rotation;
    d->snapshot_capacity = cap;
    return S_OK;
}

/* Risolve in tre sole snapshot batch tutti i target agganciati da ombre e riflessi.
   La visibilita' del widget controlla anche quella dell'effetto associato. */
static HRESULT ResolveTrackedBounds(DX *d)
{
    UINT32 attached = 0u;
    for (UINT32 i = 0; i < d->shadow_count; ++i)
        attached += d->shadow_boxes[i].bounds.attached != 0;
    for (UINT32 i = 0; i < d->reflection_count; ++i)
        attached += d->reflection_surfaces[i].bounds.attached != 0;
    if (!attached) return S_OK;
    HRESULT hr = EnsureSnapshotScratch(d, attached);
    if (FAILED(hr)) return hr;

    UINT32 n = 0u;
    for (UINT32 i = 0; i < d->shadow_count; ++i)
        if (d->shadow_boxes[i].bounds.attached)
            d->tracked_bounds[n++] = &d->shadow_boxes[i].bounds;
    for (UINT32 i = 0; i < d->reflection_count; ++i)
        if (d->reflection_surfaces[i].bounds.attached)
            d->tracked_bounds[n++] = &d->reflection_surfaces[i].bounds;

    for (UINT32 kind = PBE_WORLD_RECT; kind <= PBE_WORLD_LINE; ++kind) {
        UINT32 count = 0u;
        for (UINT32 i = 0; i < attached; ++i) {
            PbeTrackedBounds *b = d->tracked_bounds[i];
            if (b->target_kind != kind) continue;
            d->snapshot_ids[count] = b->target_id;
            d->snapshot_indices[count] = i;
            ++count;
        }
        if (!count) continue;
        const int result = LightSnapshot(kind, d->snapshot_ids, count,
                                         d->snapshot_xywh, d->snapshot_state);
        if (result < 0 || (UINT32)result != count) return E_FAIL;
        {
            int rotation_result = 0;
            if (kind == PBE_WORLD_RECT)
                rotation_result = PbeRectSnapshotRotationBatch(
                    d->snapshot_ids, count, d->snapshot_rotation);
            else if (kind == PBE_WORLD_TEXT)
                rotation_result = PbeTextSnapshotRotationBatch(
                    d->snapshot_ids, count, d->snapshot_rotation);
            else if (kind == PBE_WORLD_SPRITE)
                rotation_result = PbeSpriteSnapshotRotationBatch(
                    d->snapshot_ids, count, d->snapshot_rotation);
            else if (kind == PBE_WORLD_LINE)
                rotation_result = PbeLineSnapshotRotationBatch(
                    d->snapshot_ids, count, d->snapshot_rotation);
            if (rotation_result < 0 || (UINT32)rotation_result != count) return E_FAIL;
        }
        for (UINT32 i = 0; i < count; ++i) {
            PbeTrackedBounds *b = d->tracked_bounds[d->snapshot_indices[i]];
            const float *v = d->snapshot_xywh + 4u * i;
            int missing = !(d->snapshot_state[i] & 1u);
            if (kind == PBE_WORLD_LINE) {
                uint64_t cur_gen = PbeLineGetGeneration(b->target_id);
                if (b->target_gen == 0u && cur_gen != 0u) b->target_gen = cur_gen;
                if (b->target_gen != 0u && cur_gen != b->target_gen)
                    missing = 1;
            }
            if (missing) {
                b->visible = 0;
                b->attached = 0;
                b->target_kind = UINT32_MAX;
                b->target_gen = 0u;
                b->corner_radius = 0.0f;
                continue;
            }
            b->visible = (d->snapshot_state[i] & 3u) == 3u && v[2] > 0.0f && v[3] > 0.0f;
            b->rotation = d->snapshot_rotation[i];
            b->corner_radius = 0.0f;
            if (!b->visible) continue;
            b->x = v[0]; b->y = v[1]; b->w = v[2]; b->h = v[3];
            if (kind == PBE_WORLD_RECT) {
                PbeRectShape rect_shape;
                if (PbeRectSnapshotShape(b->target_id, &rect_shape) == PBE_OK &&
                    (rect_shape.state & 1u) && rect_shape.corner_radius > 0.0f) {
                    b->corner_radius = rect_shape.corner_radius;
                }
            }
        }
    }
    for (UINT32 i = d->shadow_count; i-- > 0u; ) {
        PbeShadowBox *box = &d->shadow_boxes[i];
        if (box->bounds.target_kind == UINT32_MAX) {
            const UINT32 last = --d->shadow_count;
            ShadowBoxGeometryFree(box);
            if (i != last) d->shadow_boxes[i] = d->shadow_boxes[last];
            memset(&d->shadow_boxes[last], 0, sizeof(d->shadow_boxes[last]));
        }
    }
    for (UINT32 i = d->reflection_count; i-- > 0u; ) {
        PbeReflectionSurface *s = &d->reflection_surfaces[i];
        if (s->bounds.target_kind == UINT32_MAX) {
            const UINT32 last = --d->reflection_count;
            if (i != last) d->reflection_surfaces[i] = d->reflection_surfaces[last];
        }
    }
    return S_OK;
}

static UINT32 LightVisibleCount(const PbeLightStore *s, float vw, float vh)
{
    UINT32 n = 0u;
    for (UINT32 i = 0u; i < s->count; ++i) {
        const PbeLight *l = &s->items[i];
        if (!l->visible || l->intensity == 0.0f ||
            (l->r == 0.0f && l->g == 0.0f && l->b == 0.0f)) continue;
        if (l->px + l->radius <= 0.0f || l->py + l->radius <= 0.0f ||
            l->px - l->radius >= vw || l->py - l->radius >= vh) continue;
        ++n;
    }
    return n;
}

/* Slot del frame gia' libero (fence atteso da Render). Riscrive solo se
   l'archivio o il viewport sono cambiati da quando lo slot e' stato scritto. */
static HRESULT LightPrepare(DX *d, FrameResources *f, UINT32 *draw)
{
    UINT32 vis;
    const float min_x = d->camera_active ? d->cam_world_bounds[0] : 0.0f;
    const float min_y = d->camera_active ? d->cam_world_bounds[1] : 0.0f;
    const float max_x = d->camera_active ? d->cam_world_bounds[2] : (float)d->width;
    const float max_y = d->camera_active ? d->cam_world_bounds[3] : (float)d->height;
    *draw = 0u;
    if (f->light_version == d->lights.version && f->light_w == d->width &&
        f->light_h == d->height && f->light_cam_version == d->camera_version) {
        *draw = f->light_upload ? f->light_count : 0u;
        return S_OK;
    }
    vis = d->camera_active
        ? LightVisibleCountBounds(&d->lights, min_x, min_y, max_x, max_y)
        : LightVisibleCount(&d->lights, (float)d->width, (float)d->height);
    if (!vis) {
        f->light_count = 0u;
        f->light_version = d->lights.version;
        f->light_w = d->width;
        f->light_h = d->height;
        f->light_cam_version = d->camera_version;
        return S_OK;
    }
    if (vis > f->light_capacity) {
        D3D12_RANGE no_read = {0, 0};
        ID3D12Resource *next = NULL;
        uint8_t *mapped = NULL;
        UINT32 cap = NextPowerOfTwo(vis);
        if (!cap) return E_OUTOFMEMORY;
        HRESULT hr = CreateBufferResource(d, (UINT64)cap * PBE_LIGHT_GPU_BYTES,
            D3D12_HEAP_TYPE_UPLOAD, D3D12_RESOURCE_STATE_GENERIC_READ, &next);
        if (FAILED(hr)) return hr;
        hr = ID3D12Resource_Map(next, 0, &no_read, (void **)&mapped);
        if (FAILED(hr)) { ID3D12Resource_Release(next); return hr; }
        if (f->light_upload) {
            if (f->light_mapped) ID3D12Resource_Unmap(f->light_upload, 0, NULL);
            ID3D12Resource_Release(f->light_upload);
        }
        f->light_upload = next;
        f->light_mapped = mapped;
        f->light_capacity = cap;
    }
    f->light_count = f->light_mapped
        ? (d->camera_active
            ? LightPackBounds(&d->lights, f->light_mapped, min_x, min_y, max_x, max_y)
            : LightPack(&d->lights, f->light_mapped, (float)d->width, (float)d->height))
        : 0u;
    f->light_version = d->lights.version;
    f->light_w = d->width;
    f->light_h = d->height;
    f->light_cam_version = d->camera_version;
    *draw = f->light_count;
    return S_OK;
}

static HRESULT ShadowUploadEnsure(DX *d, ID3D12Resource **resource, uint8_t **mapped,
                                  UINT32 *capacity, UINT32 required, UINT32 stride)
{
    D3D12_RANGE no_read = {0, 0};
    ID3D12Resource *next = NULL;
    uint8_t *next_mapped = NULL;
    UINT32 cap;
    HRESULT hr;
    if (!required) required = 1u;
    if (required <= *capacity) return S_OK;
    cap = NextPowerOfTwo(required);
    if (!cap || (UINT64)cap > UINT64_MAX / stride) return E_OUTOFMEMORY;
    hr = CreateBufferResource(d, (UINT64)cap * stride, D3D12_HEAP_TYPE_UPLOAD,
                              D3D12_RESOURCE_STATE_GENERIC_READ, &next);
    if (FAILED(hr)) return hr;
    hr = ID3D12Resource_Map(next, 0, &no_read, (void **)&next_mapped);
    if (FAILED(hr)) { ID3D12Resource_Release(next); return hr; }
    if (*resource) {
        if (*mapped) ID3D12Resource_Unmap(*resource, 0, NULL);
        ID3D12Resource_Release(*resource);
    }
    *resource = next; *mapped = next_mapped; *capacity = cap;
    return S_OK;
}

static int ShadowAlphaScratchEnsure(DX *d, UINT32 vertices, UINT32 contours)
{
    if (vertices > d->alpha_outline_vertex_capacity) {
        UINT32 cap = NextPowerOfTwo(vertices);
        float *next;
        if (!cap) return 0;
        next = (float *)realloc(d->alpha_outline_xy, (size_t)cap * 2u * sizeof(float));
        if (!next) return 0;
        d->alpha_outline_xy = next; d->alpha_outline_vertex_capacity = cap;
    }
    if (contours > d->alpha_outline_contour_capacity) {
        UINT32 cap = NextPowerOfTwo(contours);
        UINT32 *next;
        if (!cap) return 0;
        next = (UINT32 *)realloc(d->alpha_outline_contours, (size_t)cap * sizeof(UINT32));
        if (!next) return 0;
        d->alpha_outline_contours = next; d->alpha_outline_contour_capacity = cap;
    }
    return 1;
}

static HRESULT ShadowShapeCounts(const PbeShadowBox *shape, UINT32 *vertices,
                                 UINT32 *contours)
{
    if (shape->alpha_attached) {
        const int rc = (shape->bounds.target_kind == PBE_WORLD_LINE)
            ? PbeLineOutlineCopy(shape->bounds.target_id, shape->alpha_threshold,
                                 NULL, 0u, NULL, 0u, vertices, contours)
            : PbeSpriteAlphaOutlineCopy(shape->bounds.target_id,
                                        shape->alpha_threshold, NULL, 0u, NULL, 0u,
                                        vertices, contours);
        if (rc == 1 || rc == PBE_OK) return S_OK;
        if (rc == PBE_ERR_NOT_FOUND) { *vertices = *contours = 0u; return S_OK; }
        return E_FAIL;
    }
    if (!shape->vertex_count && shape->bounds.attached &&
        shape->bounds.target_kind == PBE_WORLD_RECT &&
        shape->bounds.corner_radius > 0.0f) {
        *vertices = 28u;
        *contours = 1u;
        return S_OK;
    }
    *vertices = shape->vertex_count ? shape->vertex_count : 4u;
    *contours = shape->vertex_count ? shape->contour_count : 1u;
    return S_OK;
}

static void ShadowPointAppend(PbeShadowVertexGpu *vertices, UINT32 *cursor,
                              float x, float y, float *box)
{
    vertices[*cursor].xy[0] = x; vertices[*cursor].xy[1] = y;
    ++*cursor;
    box[0] = fminf(box[0], x); box[1] = fminf(box[1], y);
    box[2] = fmaxf(box[2], x); box[3] = fmaxf(box[3], y);
}

static void ShadowTransformPoint(const PbeTrackedBounds *b, int normalized,
                                 float in_x, float in_y, float *out_x, float *out_y)
{
    float x = in_x, y = in_y;
    if (normalized) {
        x = (x - 0.5f) * b->w;
        y = (y - 0.5f) * b->h;
        if (b->attached && b->rotation != 0.0f) {
            const float cs = cosf(b->rotation), sn = sinf(b->rotation);
            const float rx = x * cs - y * sn;
            y = x * sn + y * cs; x = rx;
        }
        x += b->x + b->w * 0.5f;
        y += b->y + b->h * 0.5f;
    }
    *out_x = x; *out_y = y;
}

static void ShadowShapeWorldAabb(const PbeShadowBox *shape, float out_box[4])
{
    const PbeTrackedBounds *b = &shape->bounds;
    if (b->attached && b->rotation != 0.0f &&
        !(shape->alpha_attached && b->target_kind == PBE_WORLD_LINE)) {
        const float cx = b->x + b->w * 0.5f;
        const float cy = b->y + b->h * 0.5f;
        const float cs = fabsf(cosf(b->rotation));
        const float sn = fabsf(sinf(b->rotation));
        const float hx = 0.5f * (cs * b->w + sn * b->h);
        const float hy = 0.5f * (sn * b->w + cs * b->h);
        out_box[0] = cx - hx;
        out_box[1] = cy - hy;
        out_box[2] = cx + hx;
        out_box[3] = cy + hy;
    } else {
        out_box[0] = b->x;
        out_box[1] = b->y;
        out_box[2] = b->x + b->w;
        out_box[3] = b->y + b->h;
    }
}

/* Buffer structured dinamici: la sagoma alpha puo' avere più contorni e non ha
   un limite fisso di vertici. I poligoni normali usano lo stesso percorso GPU. */
static HRESULT ShadowPrepare(DX *d, FrameResources *f, UINT32 *count)
{
    UINT32 visible = 0u, total_vertices = 0u, total_contours = 0u;
    UINT32 max_alpha_vertices = 0u, max_alpha_contours = 0u;
    int has_light_aabb = 0;
    float light_union[4] = { FLT_MAX, FLT_MAX, -FLT_MAX, -FLT_MAX };
    HRESULT hr;
    *count = 0u;
    if (d->shadows_enabled && d->lighting_enabled) {
        const float vw = (float)d->width, vh = (float)d->height;
        const float soft = d->shadow_softness > 0.0f ? d->shadow_softness : 0.0f;
        for (UINT32 i = 0u; i < d->lights.count; ++i) {
            const PbeLight *l = &d->lights.items[i];
            float reach;
            if (!l->visible || l->intensity == 0.0f ||
                (l->r == 0.0f && l->g == 0.0f && l->b == 0.0f)) continue;
            if (l->px + l->radius <= 0.0f || l->py + l->radius <= 0.0f ||
                l->px - l->radius >= vw || l->py - l->radius >= vh) continue;
            reach = fmaxf(l->radius, soft);
            light_union[0] = fminf(light_union[0], l->px - reach);
            light_union[1] = fminf(light_union[1], l->py - reach);
            light_union[2] = fmaxf(light_union[2], l->px + reach);
            light_union[3] = fmaxf(light_union[3], l->py + reach);
            has_light_aabb = 1;
        }
    }
    for (UINT32 i = 0u; has_light_aabb && i < d->shadow_count; ++i) {
        const PbeShadowBox *shape = &d->shadow_boxes[i];
        const PbeTrackedBounds *b = &shape->bounds;
        float box[4];
        UINT32 nv = 0u, nc = 0u;
        if (!b->visible || !(b->w > 0.0f) || !(b->h > 0.0f)) continue;
        ShadowShapeWorldAabb(shape, box);
        if (box[2] < light_union[0] || box[0] > light_union[2] ||
            box[3] < light_union[1] || box[1] > light_union[3]) continue;
        hr = ShadowShapeCounts(shape, &nv, &nc);
        if (FAILED(hr)) return hr;
        if (!nv || !nc) continue;
        if (nv > UINT32_MAX - total_vertices || nc > UINT32_MAX - total_contours ||
            visible == UINT32_MAX) return E_OUTOFMEMORY;
        total_vertices += nv; total_contours += nc; ++visible;
        if (shape->alpha_attached) {
            if (nv > max_alpha_vertices) max_alpha_vertices = nv;
            if (nc > max_alpha_contours) max_alpha_contours = nc;
        }
    }
    hr = ShadowUploadEnsure(d, &f->shadow_upload, &f->shadow_mapped,
                           &f->shadow_capacity, visible, sizeof(PbeShadowGpu));
    if (FAILED(hr)) return hr;
    hr = ShadowUploadEnsure(d, &f->shadow_contour_upload, &f->shadow_contour_mapped,
                           &f->shadow_contour_capacity, total_contours,
                           sizeof(PbeShadowContourGpu));
    if (FAILED(hr)) return hr;
    hr = ShadowUploadEnsure(d, &f->shadow_vertex_upload, &f->shadow_vertex_mapped,
                           &f->shadow_vertex_capacity, total_vertices,
                           sizeof(PbeShadowVertexGpu));
    if (FAILED(hr)) return hr;
    if (!ShadowAlphaScratchEnsure(d, max_alpha_vertices, max_alpha_contours))
        return E_OUTOFMEMORY;

    PbeShadowGpu *out = (PbeShadowGpu *)f->shadow_mapped;
    PbeShadowContourGpu *out_contours = (PbeShadowContourGpu *)f->shadow_contour_mapped;
    PbeShadowVertexGpu *out_vertices = (PbeShadowVertexGpu *)f->shadow_vertex_mapped;
    if (!visible) {
        memset(out, 0, sizeof(*out));
        memset(out_contours, 0, sizeof(*out_contours));
        memset(out_vertices, 0, sizeof(*out_vertices));
        return S_OK;
    }

    UINT32 dst = 0u, contour_cursor = 0u, vertex_cursor = 0u;
    for (UINT32 i = 0u; i < d->shadow_count; ++i) {
        const PbeShadowBox *shape = &d->shadow_boxes[i];
        const PbeTrackedBounds *b = &shape->bounds;
        float box[4];
        UINT32 nv = 0u, nc = 0u;
        if (dst >= f->shadow_capacity) break;
        if (!has_light_aabb || !b->visible || !(b->w > 0.0f) || !(b->h > 0.0f)) continue;
        ShadowShapeWorldAabb(shape, box);
        if (box[2] < light_union[0] || box[0] > light_union[2] ||
            box[3] < light_union[1] || box[1] > light_union[3]) continue;
        if (shape->alpha_attached) {
            const int is_line = (b->target_kind == PBE_WORLD_LINE);
            const int rc = is_line
                ? PbeLineOutlineCopy(b->target_id, shape->alpha_threshold,
                    d->alpha_outline_xy, d->alpha_outline_vertex_capacity,
                    d->alpha_outline_contours, d->alpha_outline_contour_capacity, &nv, &nc)
                : PbeSpriteAlphaOutlineCopy(b->target_id, shape->alpha_threshold,
                    d->alpha_outline_xy, d->alpha_outline_vertex_capacity,
                    d->alpha_outline_contours, d->alpha_outline_contour_capacity, &nv, &nc);
            if (rc == 1 || rc == PBE_ERR_NOT_FOUND) continue;
            if (rc != PBE_OK) return E_FAIL;
            if (!nc || nc > f->shadow_contour_capacity - contour_cursor) continue;
            {
                UINT32 total_n = 0u;
                int fits = 1;
                for (UINT32 c = 0u; c < nc; ++c) {
                    const UINT32 n = d->alpha_outline_contours[c];
                    if (n > d->alpha_outline_vertex_capacity - total_n ||
                        n > f->shadow_vertex_capacity - vertex_cursor - total_n) {
                        fits = 0;
                        break;
                    }
                    total_n += n;
                }
                if (!fits || !total_n) continue;
            }
            PbeShadowGpu *g = &out[dst++];
            memset(g, 0, sizeof(*g));
            g->contour_start = contour_cursor; g->contour_count = nc;
            g->vertex_start = vertex_cursor;
            g->box[0] = g->box[1] = FLT_MAX;
            g->box[2] = g->box[3] = -FLT_MAX;
            UINT32 src_vertex = 0u;
            for (UINT32 c = 0u; c < nc; ++c) {
                const UINT32 n = d->alpha_outline_contours[c];
                PbeShadowContourGpu *cg = &out_contours[contour_cursor++];
                cg->vertex_start = vertex_cursor; cg->vertex_count = n;
                cg->pad[0] = cg->pad[1] = 0u;
                for (UINT32 k = 0u; k < n; ++k) {
                    float x, y;
                    ShadowTransformPoint(b, is_line ? 0 : 1,
                        d->alpha_outline_xy[2u * src_vertex],
                        d->alpha_outline_xy[2u * src_vertex + 1u], &x, &y);
                    ShadowPointAppend(out_vertices, &vertex_cursor, x, y, g->box);
                    ++src_vertex;
                }
            }
        } else {
            hr = ShadowShapeCounts(shape, &nv, &nc);
            if (FAILED(hr)) return hr;
            if (!nv || !nc) continue;
            if (nc > f->shadow_contour_capacity - contour_cursor ||
                nv > f->shadow_vertex_capacity - vertex_cursor) continue;
            PbeShadowGpu *g = &out[dst++];
            memset(g, 0, sizeof(*g));
            g->contour_start = contour_cursor; g->contour_count = nc;
            g->vertex_start = vertex_cursor;
            g->box[0] = g->box[1] = FLT_MAX;
            g->box[2] = g->box[3] = -FLT_MAX;
            UINT32 src_vertex = 0u;
            const int rounded_rect = (!shape->vertex_count && b->attached &&
                                      b->target_kind == PBE_WORLD_RECT &&
                                      b->corner_radius > 0.0f &&
                                      b->w > 0.0f && b->h > 0.0f);
            for (UINT32 c = 0u; c < nc; ++c) {
                const UINT32 n = shape->vertex_count ? shape->contour_counts[c]
                               : (rounded_rect ? 28u : 4u);
                if (n > f->shadow_vertex_capacity - vertex_cursor) break;
                PbeShadowContourGpu *cg = &out_contours[contour_cursor++];
                cg->vertex_start = vertex_cursor; cg->vertex_count = n;
                cg->pad[0] = cg->pad[1] = 0u;
                if (rounded_rect) {
                    const float max_r = 0.5f * fminf(b->w, b->h);
                    const float r = fminf(b->corner_radius, max_r);
                    const float rx = r / b->w;
                    const float ry = r / b->h;
                    const float centers[4][2] = {
                        { 1.0f - rx, ry },
                        { 1.0f - rx, 1.0f - ry },
                        { rx, 1.0f - ry },
                        { rx, ry }
                    };
                    const float a_start[4] = {
                        -1.57079632679f, 0.0f, 1.57079632679f, 3.14159265359f
                    };
                    for (UINT32 q = 0u; q < 4u; ++q) {
                        for (UINT32 s_idx = 0u; s_idx < 7u; ++s_idx) {
                            const float ang = a_start[q] + ((float)s_idx / 6.0f) * 1.57079632679f;
                            const float ix = centers[q][0] + cosf(ang) * rx;
                            const float iy = centers[q][1] + sinf(ang) * ry;
                            float x, y;
                            ShadowTransformPoint(b, 1, ix, iy, &x, &y);
                            ShadowPointAppend(out_vertices, &vertex_cursor, x, y, g->box);
                        }
                    }
                } else {
                    for (UINT32 k = 0u; k < n; ++k) {
                        float ix, iy, x, y;
                        if (shape->vertex_count) {
                            ix = shape->vertices[2u * src_vertex];
                            iy = shape->vertices[2u * src_vertex + 1u];
                            ++src_vertex;
                        } else {
                            static const float corners[8] = { 0,0, 1,0, 1,1, 0,1 };
                            ix = corners[2u * k]; iy = corners[2u * k + 1u];
                        }
                        ShadowTransformPoint(b, shape->vertex_count
                            ? shape->vertices_normalized : 1,
                                             ix, iy, &x, &y);
                        ShadowPointAppend(out_vertices, &vertex_cursor, x, y, g->box);
                    }
                }
            }
        }
    }
    *count = dst;
    return S_OK;
}

static void ReflectionSurfaceGpuGeometry(const PbeReflectionSurface *s,
                                         const PbeTrackedBounds *b,
                                         float rect[4], float plane[4], float *depth)
{
    if (!s->oriented) {
        rect[0] = b->x; rect[1] = b->y; rect[2] = b->x + b->w; rect[3] = b->y + b->h;
        plane[0] = b->x; plane[1] = b->y; plane[2] = b->x + b->w; plane[3] = b->y;
        *depth = b->h;
        return;
    }
    float x0 = s->p0[0], y0 = s->p0[1], x1 = s->p1[0], y1 = s->p1[1];
    if (s->panel_attached) {
        const float cx = b->x + b->w * 0.5f, cy = b->y + b->h * 0.5f;
        const float cs = cosf(b->rotation), sn = sinf(b->rotation);
        const float lx0 = (s->local_p0[0] - 0.5f) * b->w;
        const float ly0 = (s->local_p0[1] - 0.5f) * b->h;
        const float lx1 = (s->local_p1[0] - 0.5f) * b->w;
        const float ly1 = (s->local_p1[1] - 0.5f) * b->h;
        x0 = cx + lx0 * cs - ly0 * sn; y0 = cy + lx0 * sn + ly0 * cs;
        x1 = cx + lx1 * cs - ly1 * sn; y1 = cy + lx1 * sn + ly1 * cs;
    }
    const float dx = x1 - x0, dy = y1 - y0;
    const float edge_len = hypotf(dx, dy);
    const float nx = edge_len > 0.0f ? -dy / edge_len : 0.0f;
    const float ny = edge_len > 0.0f ? dx / edge_len : 0.0f;
    const float x2 = x1 + nx * s->depth, y2 = y1 + ny * s->depth;
    const float x3 = x0 + nx * s->depth, y3 = y0 + ny * s->depth;
    rect[0] = fminf(fminf(x0, x1), fminf(x2, x3));
    rect[1] = fminf(fminf(y0, y1), fminf(y2, y3));
    rect[2] = fmaxf(fmaxf(x0, x1), fmaxf(x2, x3));
    rect[3] = fmaxf(fmaxf(y0, y1), fmaxf(y2, y3));
    plane[0] = x0; plane[1] = y0; plane[2] = x1; plane[3] = y1;
    *depth = s->depth;
}

static HRESULT ReflectionPrepare(DX *d, FrameResources *f, UINT32 *count)
{
    UINT32 visible = 0u;
    for (UINT32 i = 0; i < d->reflection_count; ++i) {
        const PbeReflectionSurface *s = &d->reflection_surfaces[i];
        visible += s->bounds.visible && s->bounds.w > 0.0f && s->bounds.h > 0.0f;
    }
    const UINT32 needed = visible ? visible : 1u;
    *count = visible;
    if (needed > f->reflection_capacity) {
        D3D12_RANGE no_read = {0, 0};
        ID3D12Resource *next = NULL;
        uint8_t *mapped = NULL;
        UINT32 cap = NextPowerOfTwo(needed);
        if (!cap) return E_OUTOFMEMORY;
        HRESULT hr = CreateBufferResource(d, (UINT64)cap * sizeof(PbeReflectionGpu),
            D3D12_HEAP_TYPE_UPLOAD, D3D12_RESOURCE_STATE_GENERIC_READ, &next);
        if (FAILED(hr)) return hr;
        hr = ID3D12Resource_Map(next, 0, &no_read, (void **)&mapped);
        if (FAILED(hr)) { ID3D12Resource_Release(next); return hr; }
        if (f->reflection_upload) {
            if (f->reflection_mapped) ID3D12Resource_Unmap(f->reflection_upload, 0, NULL);
            ID3D12Resource_Release(f->reflection_upload);
        }
        f->reflection_upload = next;
        f->reflection_mapped = mapped;
        f->reflection_capacity = cap;
    }
    PbeReflectionGpu *out = (PbeReflectionGpu *)f->reflection_mapped;
    if (!visible) memset(out, 0, sizeof(*out));
    else {
        UINT32 dst = 0u;
        for (UINT32 i = 0; i < d->reflection_count; ++i) {
            const PbeReflectionSurface *s = &d->reflection_surfaces[i];
            const PbeTrackedBounds *b = &s->bounds;
            if (!b->visible || !(b->w > 0.0f) || !(b->h > 0.0f)) continue;
            PbeReflectionGpu *r = &out[dst++];
            memset(r, 0, sizeof(*r));
            float depth;
            ReflectionSurfaceGpuGeometry(s, b, r->box, r->plane, &depth);
            if (d->camera_active) {
                const float x0 = r->plane[0], y0 = r->plane[1];
                const float x1 = r->plane[2], y1 = r->plane[3];
                const float sx0 = x0 * d->cam_gpu[0] + y0 * d->cam_gpu[2] + d->cam_gpu[4];
                const float sy0 = x0 * d->cam_gpu[1] + y0 * d->cam_gpu[3] + d->cam_gpu[5];
                const float sx1 = x1 * d->cam_gpu[0] + y1 * d->cam_gpu[2] + d->cam_gpu[4];
                const float sy1 = x1 * d->cam_gpu[1] + y1 * d->cam_gpu[3] + d->cam_gpu[5];
                const float edx = sx1 - sx0, edy = sy1 - sy0;
                const float elen = hypotf(edx, edy);
                const float sdepth = depth * d->cam_zoom;
                const float nx = elen > 0.0f ? -edy / elen : 0.0f;
                const float ny = elen > 0.0f ? edx / elen : 0.0f;
                const float sx2 = sx1 + nx * sdepth, sy2 = sy1 + ny * sdepth;
                const float sx3 = sx0 + nx * sdepth, sy3 = sy0 + ny * sdepth;
                r->plane[0] = sx0; r->plane[1] = sy0;
                r->plane[2] = sx1; r->plane[3] = sy1;
                r->box[0] = fminf(fminf(sx0, sx1), fminf(sx2, sx3));
                r->box[1] = fminf(fminf(sy0, sy1), fminf(sy2, sy3));
                r->box[2] = fmaxf(fmaxf(sx0, sx1), fmaxf(sx2, sx3));
                r->box[3] = fmaxf(fmaxf(sy0, sy1), fmaxf(sy2, sy3));
                r->params[3] = sdepth;
                r->params[0] = s->opacity;
                r->params[1] = s->fade * d->cam_zoom;
                r->params[2] = s->blur * d->cam_zoom;
            } else {
                r->params[3] = depth;
                r->params[0] = s->opacity; r->params[1] = s->fade; r->params[2] = s->blur;
            }
            r->tint[0] = s->tint[0]; r->tint[1] = s->tint[1]; r->tint[2] = s->tint[2];
        }
    }
    return S_OK;
}

static void RecordLightPasses(DX *d, FrameResources *f,
                              D3D12_CPU_DESCRIPTOR_HANDLE backbuffer_rtv,
                              UINT32 count, UINT32 shadow_count,
                              UINT32 reflection_count)
{
    ID3D12GraphicsCommandList *list = f->list;
    D3D12_CPU_DESCRIPTOR_HANDLE light_rtv =
        ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->light_rtv_heap);
    D3D12_RESOURCE_BARRIER to_read[4];
    const float ambient[4] = {
        d->lighting_enabled ? d->ambient_color[0] * d->ambient_intensity : 1.0f,
        d->lighting_enabled ? d->ambient_color[1] * d->ambient_intensity : 1.0f,
        d->lighting_enabled ? d->ambient_color[2] * d->ambient_intensity : 1.0f, 1.0f };
    light_rtv.ptr += 3u * ID3D12Device_GetDescriptorHandleIncrementSize(d->device,
        D3D12_DESCRIPTOR_HEAP_TYPE_RTV);

    if (d->lighting_enabled && d->sprite_normal_maps_active)
        Transition(list, d->light_normal_rt, D3D12_RESOURCE_STATE_RENDER_TARGET,
                   D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE);
    Transition(list, d->light_accum_rt, D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE,
               D3D12_RESOURCE_STATE_RENDER_TARGET);
    ID3D12GraphicsCommandList_OMSetRenderTargets(list, 1, &light_rtv, FALSE, NULL);
    ID3D12GraphicsCommandList_ClearRenderTargetView(list, light_rtv, ambient, 0, NULL);
    ID3D12GraphicsCommandList_RSSetViewports(list, 1, &d->viewport);
    ID3D12GraphicsCommandList_RSSetScissorRects(list, 1, &d->scissor);
    if (count && f->light_upload) {
        const float lc[8] = {
            d->viewport_size[0], d->viewport_size[1],
            d->cam_gpu[4], d->cam_gpu[5],
            d->cam_gpu[0], d->cam_gpu[1], d->cam_gpu[2], d->cam_gpu[3]
        };
        ID3D12DescriptorHeap *light_heap = d->light_srv_heap;
        D3D12_GPU_DESCRIPTOR_HANDLE normal_srv =
            ID3D12DescriptorHeap_GetGPUDescriptorHandleForHeapStart(light_heap);
        normal_srv.ptr += 4u * ID3D12Device_GetDescriptorHandleIncrementSize(
            d->device, D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV);
        ID3D12GraphicsCommandList_SetDescriptorHeaps(list, 1, &light_heap);
        ID3D12GraphicsCommandList_SetGraphicsRootSignature(list, d->light_root);
        ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 6, normal_srv);
        ID3D12GraphicsCommandList_SetPipelineState(list, d->light_pipeline);
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 8, lc, 0);
        ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(list, 1,
            ID3D12Resource_GetGPUVirtualAddress(f->light_upload));
        ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(list, 2,
            ID3D12Resource_GetGPUVirtualAddress(f->shadow_upload));
        ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(list, 3,
            ID3D12Resource_GetGPUVirtualAddress(f->shadow_contour_upload));
        ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(list, 4,
            ID3D12Resource_GetGPUVirtualAddress(f->shadow_vertex_upload));
        float shadow_params[5] = {
            (float)shadow_count, d->shadow_softness,
            d->shadows_enabled ? 1.0f : 0.0f,
            (d->shadow_softness <= 0.0f) ? 1.0f : 5.0f,
            d->sprite_normal_maps_active ? 1.0f : 0.0f
        };
        ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 5, 5,
                                                               shadow_params, 0);
        ID3D12GraphicsCommandList_IASetPrimitiveTopology(list,
            D3D_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP);
        ID3D12GraphicsCommandList_IASetVertexBuffers(list, 0, 0, NULL);
        ID3D12GraphicsCommandList_DrawInstanced(list, 4u, count, 0u, 0u);
    }

    memset(to_read, 0, sizeof(to_read));
    const UINT read_count = d->lighting_enabled ? 3u : 2u;
    for (UINT32 i = 0; i < read_count; ++i) {
        to_read[i].Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
        to_read[i].Transition.pResource = d->lighting_enabled
            ? (i == 2u ? d->light_unlit_rt : (i ? d->light_accum_rt : d->light_scene_rt))
            : (i ? d->light_accum_rt : d->light_scene_rt);
        to_read[i].Transition.Subresource = D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;
        to_read[i].Transition.StateBefore = D3D12_RESOURCE_STATE_RENDER_TARGET;
        to_read[i].Transition.StateAfter = D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE;
    }
    ID3D12GraphicsCommandList_ResourceBarrier(list, read_count, to_read);
    if (d->bloom_enabled && d->bloom_prefilter_pso && d->bloom_mips[0])
        RecordBloomPasses(d, f);

    ID3D12GraphicsCommandList_OMSetRenderTargets(list, 1, &backbuffer_rtv, FALSE, NULL);
    ID3D12GraphicsCommandList_SetDescriptorHeaps(list, 1, &d->light_srv_heap);
    ID3D12GraphicsCommandList_SetGraphicsRootSignature(list, d->light_comp_root);
    ID3D12GraphicsCommandList_SetPipelineState(list, d->light_comp_pipeline);
    const float eff_ref_y = d->camera_active
        ? (d->reflection_y * d->cam_gpu[3] + d->cam_gpu[5]) : d->reflection_y;
    const float eff_ref_fade = d->camera_active ? (d->reflection_fade * d->cam_zoom) : d->reflection_fade;
    const float eff_ref_blur = d->camera_active ? (d->reflection_blur * d->cam_zoom) : d->reflection_blur;
    const float reflection_constants[15] = {
        d->lighting_enabled ? 1.0f : 0.0f,
        d->reflection_enabled ? 1.0f : 0.0f,
        eff_ref_y, d->reflection_opacity, eff_ref_fade,
        eff_ref_blur, d->reflection_tint[0], d->reflection_tint[1],
        d->reflection_tint[2], (float)reflection_count,
        (d->bloom_enabled && d->bloom_mips[0]) ? 1.0f : 0.0f,
        d->bloom_intensity,
        (float)d->tonemap_mode,
        d->tonemap_exposure > 0.0f ? d->tonemap_exposure : 1.0f,
        (d->color_space == PBE_COLORSPACE_LINEAR) ? 1.0f : 0.0f
    };
    ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(list, 0, 15,
                                                            reflection_constants, 0);
    ID3D12GraphicsCommandList_SetGraphicsRootDescriptorTable(list, 1,
        ID3D12DescriptorHeap_GetGPUDescriptorHandleForHeapStart(d->light_srv_heap));
    ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(list, 2,
        ID3D12Resource_GetGPUVirtualAddress(f->reflection_upload));
    ID3D12GraphicsCommandList_IASetPrimitiveTopology(list,
        D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
    ID3D12GraphicsCommandList_IASetVertexBuffers(list, 0, 0, NULL);
    ID3D12GraphicsCommandList_DrawInstanced(list, 3, 1, 0, 0);
}

static HRESULT CreatePipeline(DX *d, int mrt_only)
{
    HRESULT hr = S_OK;
    ID3DBlob *signature = NULL, *errors = NULL, *vs = NULL, *ps = NULL;
    D3D12_ROOT_PARAMETER params[ROOT_PARAMS];
    D3D12_ROOT_SIGNATURE_DESC rs_desc;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso_desc;
    const char *shader;
    size_t shader_bytes;
    if (d->rect_format == PBE_RECT_GPU_XY_RGBA8 ||
        d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA) {
        shader = HLSL_RECT_XY_RGBA8;
        shader_bytes = sizeof(HLSL_RECT_XY_RGBA8) - 1u;
    } else if (d->rect_format == PBE_RECT_GPU_RGBA8) {
        shader = HLSL_RECT_RGBA8;
        shader_bytes = sizeof(HLSL_RECT_RGBA8) - 1u;
    } else {
        shader = HLSL_RECT_RGBA32;
        shader_bytes = sizeof(HLSL_RECT_RGBA32) - 1u;
    }

    if (!mrt_only) {
        memset(params, 0, sizeof(params));
        params[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        params[0].Constants.ShaderRegister = 0;
        params[0].Constants.RegisterSpace = 0;
        params[0].Constants.Num32BitValues =
            (d->rect_format == PBE_RECT_GPU_XY_RGBA8 ||
             d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA) ? 12u : 10u;
        params[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[1].Descriptor.ShaderRegister = 0;
        params[1].Descriptor.RegisterSpace = 0;
        params[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[2].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[2].Descriptor.ShaderRegister = 1;
        params[2].Descriptor.RegisterSpace = 0;
        params[2].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[3].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[3].Descriptor.ShaderRegister = 2;
        params[3].Descriptor.RegisterSpace = 0;
        params[3].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[4].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[4].Descriptor.ShaderRegister = 3;
        params[4].Descriptor.RegisterSpace = 0;
        params[4].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;

        memset(&rs_desc, 0, sizeof(rs_desc));
        rs_desc.NumParameters = ROOT_PARAMS;
        rs_desc.pParameters = params;
        hr = D3D12SerializeRootSignature(&rs_desc, D3D_ROOT_SIGNATURE_VERSION_1,
                                         &signature, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = ID3D12Device_CreateRootSignature(d->device, 0,
                ID3D10Blob_GetBufferPointer(signature), ID3D10Blob_GetBufferSize(signature),
                &IID_ID3D12RootSignature, (void **)&d->root_signature);
        if (FAILED(hr)) goto done;

        hr = PbeD3DCompile(shader, shader_bytes, NULL, NULL, NULL,
                        "VSMain", "vs_5_0", D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &vs, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = PbeD3DCompile(shader, shader_bytes, NULL, NULL, NULL,
                        "PSRect", "ps_5_0", D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &ps, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
    } else if (!d->root_signature) {
        return E_UNEXPECTED;
    }

    RectPsoCommon(&pso_desc, d->root_signature);
    if (!mrt_only) {
        pso_desc.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
        pso_desc.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
        pso_desc.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
        pso_desc.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    }
    hr = CreateScenePso(d, &pso_desc, shader, shader_bytes, "VSMain", "PSRect", "vs_5_0", "ps_5_0", &d->pipeline, &d->pipeline_mrt, mrt_only);
    if (SUCCEEDED(hr))
        hr = CreateSceneBlendPsos(d, &pso_desc, 0, shader, shader_bytes, "VSMain", "PSRect", "vs_5_0", "ps_5_0", d->pipeline_blend, d->pipeline_blend_mrt, mrt_only);

done:
    if (signature) ID3D10Blob_Release(signature);
    if (errors) ID3D10Blob_Release(errors);
    if (vs) ID3D10Blob_Release(vs);
    if (ps) ID3D10Blob_Release(ps);
    return hr;
}

static HRESULT CreateRectExtrudePipeline(DX *d, int mrt_only)
{
    HRESULT hr = S_OK;
    ID3DBlob *signature = NULL, *errors = NULL, *vs = NULL, *ps = NULL;
    D3D12_ROOT_PARAMETER params[6];
    D3D12_ROOT_SIGNATURE_DESC rs_desc;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso_desc;
    const char *shader;
    size_t shader_bytes;
    if (d->rect_format == PBE_RECT_GPU_XY_RGBA8 ||
        d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA) {
        shader = HLSL_RECT_EXTRUDE_XY_RGBA8;
        shader_bytes = sizeof(HLSL_RECT_EXTRUDE_XY_RGBA8) - 1u;
    } else if (d->rect_format == PBE_RECT_GPU_RGBA8) {
        shader = HLSL_RECT_EXTRUDE_RGBA8;
        shader_bytes = sizeof(HLSL_RECT_EXTRUDE_RGBA8) - 1u;
    } else {
        shader = HLSL_RECT_EXTRUDE_RGBA32;
        shader_bytes = sizeof(HLSL_RECT_EXTRUDE_RGBA32) - 1u;
    }

    if (!mrt_only) {
        memset(params, 0, sizeof(params));
        params[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        params[0].Constants.ShaderRegister = 0;
        params[0].Constants.RegisterSpace = 0;
        params[0].Constants.Num32BitValues =
            (d->rect_format == PBE_RECT_GPU_XY_RGBA8 ||
             d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA) ? 12u : 10u;
        params[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        for (UINT k = 0u; k < 5u; ++k) {
            params[1u + k].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
            params[1u + k].Descriptor.ShaderRegister = k;
            params[1u + k].Descriptor.RegisterSpace = 0;
            params[1u + k].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        }

        memset(&rs_desc, 0, sizeof(rs_desc));
        rs_desc.NumParameters = 6u;
        rs_desc.pParameters = params;
        hr = D3D12SerializeRootSignature(&rs_desc, D3D_ROOT_SIGNATURE_VERSION_1,
                                         &signature, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = ID3D12Device_CreateRootSignature(d->device, 0,
                ID3D10Blob_GetBufferPointer(signature), ID3D10Blob_GetBufferSize(signature),
                &IID_ID3D12RootSignature, (void **)&d->extrude_root);
        if (FAILED(hr)) goto done;

        hr = PbeD3DCompile(shader, shader_bytes, NULL, NULL, NULL,
                        "VSMain", "vs_5_0", D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &vs, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = PbeD3DCompile(shader, shader_bytes, NULL, NULL, NULL,
                        "PSRect", "ps_5_0", D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &ps, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
    } else if (!d->extrude_root) {
        return E_UNEXPECTED;
    }

    RectPsoCommon(&pso_desc, d->extrude_root);
    pso_desc.PrimitiveTopologyType = D3D12_PRIMITIVE_TOPOLOGY_TYPE_TRIANGLE;
    if (!mrt_only) {
        pso_desc.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
        pso_desc.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
        pso_desc.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
        pso_desc.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    }
    hr = CreateScenePso(d, &pso_desc, shader, shader_bytes, "VSMain", "PSRect",
                        "vs_5_0", "ps_5_0", &d->extrude_pipeline,
                        &d->extrude_pipeline_mrt, mrt_only);

done:
    if (signature) ID3D10Blob_Release(signature);
    if (errors) ID3D10Blob_Release(errors);
    if (vs) ID3D10Blob_Release(vs);
    if (ps) ID3D10Blob_Release(ps);
    return hr;
}

static void ReleaseRectExtrudeBuffer(DX *d)
{
    if (!d) return;
    if (d->extrude_buffer) {
        ID3D12Resource_Release(d->extrude_buffer);
        d->extrude_buffer = NULL;
    }
    d->gpu_extrude_capacity = 0u;
    d->extrude_state = D3D12_RESOURCE_STATE_COPY_DEST;
    for (UINT32 i = 0u; i < FRAME_COUNT; ++i) {
        FrameResources *f = &d->frames[i];
        if (f->extrude_upload) {
            if (f->extrude_mapped) ID3D12Resource_Unmap(f->extrude_upload, 0, NULL);
            ID3D12Resource_Release(f->extrude_upload);
            f->extrude_upload = NULL;
        }
        f->extrude_mapped = NULL;
        f->extrude_upload_capacity = 0u;
    }
}

static HRESULT EnsureRectExtrudeGpuResources(DX *d, UINT32 need_instances,
                                             FrameResources *frame, int *resized)
{
    HRESULT hr;
    UINT32 old_cap = d->gpu_extrude_capacity;
    UINT32 target_cap = old_cap;
    if (resized) *resized = 0;
    if (!d->extrude_pipeline) {
        hr = CreateRectExtrudePipeline(d, 0);
        if (FAILED(hr)) return hr;
    } else if (d->lighting_enabled && !d->extrude_pipeline_mrt) {
        hr = CreateRectExtrudePipeline(d, 1);
        if (FAILED(hr)) return hr;
    }
    if (need_instances > old_cap || (!d->extrude_buffer && need_instances)) {
        target_cap = DesiredCapacity(need_instances, old_cap);
        if (!target_cap) target_cap = need_instances;
        UINT64 bytes = (UINT64)target_cap * sizeof(PbeRectExtrude);
        ID3D12Resource *new_buf = NULL;
        if (bytes / sizeof(PbeRectExtrude) != (UINT64)target_cap) return E_OUTOFMEMORY;
        hr = CreateBufferResource(d, bytes, D3D12_HEAP_TYPE_DEFAULT,
                                  D3D12_RESOURCE_STATE_COPY_DEST, &new_buf);
        if (FAILED(hr)) return hr;
        RetireResource(d, d->extrude_buffer, 0);
        d->extrude_buffer = new_buf;
        d->gpu_extrude_capacity = target_cap;
        d->extrude_state = D3D12_RESOURCE_STATE_COPY_DEST;
        if (resized) *resized = 1;
    }
    if (d->gpu_extrude_capacity && frame &&
        (!frame->extrude_upload || frame->extrude_upload_capacity < d->gpu_extrude_capacity)) {
        UINT32 up_cap = d->gpu_extrude_capacity;
        UINT64 up_bytes = (UINT64)up_cap * sizeof(PbeRectExtrude);
        ID3D12Resource *new_up = NULL;
        uint8_t *mapped = NULL;
        D3D12_RANGE no_read = {0, 0};
        if (up_bytes / sizeof(PbeRectExtrude) != (UINT64)up_cap) return E_OUTOFMEMORY;
        hr = CreateBufferResource(d, up_bytes, D3D12_HEAP_TYPE_UPLOAD,
                                  D3D12_RESOURCE_STATE_GENERIC_READ, &new_up);
        if (FAILED(hr)) return hr;
        hr = ID3D12Resource_Map(new_up, 0, &no_read, (void **)&mapped);
        if (FAILED(hr)) {
            ID3D12Resource_Release(new_up);
            return hr;
        }
        RetireResource(d, frame->extrude_upload, frame->extrude_mapped != NULL);
        frame->extrude_upload = new_up;
        frame->extrude_mapped = mapped;
        frame->extrude_upload_capacity = up_cap;
        if (resized) *resized = 1;
    }
    return S_OK;
}

static HRESULT CreateFastPipeline(DX *d, int mrt_only)
{
    HRESULT hr = S_OK;
    ID3DBlob *signature = NULL, *errors = NULL, *vs = NULL, *ps = NULL;
    ID3DBlob *vs_op = NULL, *ps_op = NULL;
    D3D12_ROOT_PARAMETER params[2];
    D3D12_ROOT_SIGNATURE_DESC rs_desc;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso_desc;
    D3D12_INPUT_ELEMENT_DESC input[4];
    const int xy_layout = d->rect_format == PBE_RECT_GPU_XY_RGBA8 ||
                          d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA;
    const int xy_soa_layout = d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA;
    const char *shader = xy_soa_layout ? HLSL_RECT_FAST_XY_SOA
        : (xy_layout ? HLSL_RECT_FAST_XY : HLSL_RECT_FAST);
    const size_t shader_bytes = xy_soa_layout ? sizeof(HLSL_RECT_FAST_XY_SOA) - 1u
        : (xy_layout ? sizeof(HLSL_RECT_FAST_XY) - 1u : sizeof(HLSL_RECT_FAST) - 1u);
    const UINT input_count = xy_soa_layout ? 4u : 3u;

    if (!mrt_only) {
        memset(params, 0, sizeof(params));
        params[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        params[0].Constants.ShaderRegister = 0;
        params[0].Constants.RegisterSpace = 0;
        params[0].Constants.Num32BitValues = xy_layout ? 12u : 10u;
        params[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[1].Descriptor.ShaderRegister = 0;
        params[1].Descriptor.RegisterSpace = 0;
        params[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        memset(&rs_desc, 0, sizeof(rs_desc));
        rs_desc.NumParameters = 2;
        rs_desc.pParameters = params;
        rs_desc.Flags = D3D12_ROOT_SIGNATURE_FLAG_ALLOW_INPUT_ASSEMBLER_INPUT_LAYOUT;
        hr = D3D12SerializeRootSignature(&rs_desc, D3D_ROOT_SIGNATURE_VERSION_1,
                                         &signature, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = ID3D12Device_CreateRootSignature(d->device, 0,
                ID3D10Blob_GetBufferPointer(signature), ID3D10Blob_GetBufferSize(signature),
                &IID_ID3D12RootSignature, (void **)&d->fast_root_signature);
        if (FAILED(hr)) goto done;

        hr = PbeD3DCompile(shader, shader_bytes,
                        NULL, NULL, NULL, "VSFast", "vs_5_0",
                        D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &vs, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = PbeD3DCompile(shader, shader_bytes,
                        NULL, NULL, NULL, "PSRect", "ps_5_0",
                        D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &ps, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
    } else if (!d->fast_root_signature) {
        return E_UNEXPECTED;
    }

    memset(input, 0, sizeof(input));
    input[0].SemanticName = "POSITION";
    input[0].Format = xy_soa_layout ? DXGI_FORMAT_R32_FLOAT
        : (xy_layout ? DXGI_FORMAT_R32G32_FLOAT : DXGI_FORMAT_R32G32B32A32_FLOAT);
    input[0].InputSlot = 0;
    input[0].AlignedByteOffset = 0;
    input[0].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
    input[0].InstanceDataStepRate = 1;

    if (xy_soa_layout) {
        input[1].SemanticName = "TEXCOORD";
        input[1].Format = DXGI_FORMAT_R32_FLOAT;
        input[1].InputSlot = 1;
        input[1].AlignedByteOffset = 0;
        input[1].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
        input[1].InstanceDataStepRate = 1;
        input[2].SemanticName = "COLOR";
        input[2].Format = DXGI_FORMAT_R8G8B8A8_UNORM;
        input[2].InputSlot = 2;
        input[2].AlignedByteOffset = 0;
        input[2].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
        input[2].InstanceDataStepRate = 1;
        input[3].SemanticName = "TEXCOORD";
        input[3].SemanticIndex = 1;
        input[3].Format = DXGI_FORMAT_R32_FLOAT;
        input[3].InputSlot = 3;
        input[3].AlignedByteOffset = 0;
        input[3].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
        input[3].InstanceDataStepRate = 1;
    } else {
        input[1].SemanticName = "COLOR";
        input[1].Format = d->rect_format != PBE_RECT_GPU_RGBA32
            ? DXGI_FORMAT_R8G8B8A8_UNORM : DXGI_FORMAT_R32G32B32A32_FLOAT;
        input[1].InputSlot = 0;
        input[1].AlignedByteOffset = xy_layout ? 8u : 16u;
        input[1].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
        input[1].InstanceDataStepRate = 1;
        input[2].SemanticName = "TEXCOORD";
        input[2].SemanticIndex = 1;
        input[2].Format = DXGI_FORMAT_R32_FLOAT;
        input[2].InputSlot = 1;
        input[2].AlignedByteOffset = 0;
        input[2].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
        input[2].InstanceDataStepRate = 1;
    }

    RectPsoCommon(&pso_desc, d->fast_root_signature);
    pso_desc.InputLayout.pInputElementDescs = input;
    pso_desc.InputLayout.NumElements = input_count;
    if (!mrt_only) {
        pso_desc.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
        pso_desc.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
        pso_desc.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
        pso_desc.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    }
    hr = CreateScenePso(d, &pso_desc, shader, shader_bytes, "VSFast", "PSRect", "vs_5_0", "ps_5_0", &d->fast_pipeline, &d->fast_pipeline_mrt, mrt_only);
    if (SUCCEEDED(hr))
        hr = CreateSceneBlendPsos(d, &pso_desc, 0, shader, shader_bytes, "VSFast", "PSRect", "vs_5_0", "ps_5_0", d->fast_pipeline_blend, d->fast_pipeline_blend_mrt, mrt_only);
    if (FAILED(hr)) goto done;

    /* Variante senza blending: attivabile solo quando tutti i colori hanno alpha=255.
       La PSO normale resta intatta per trasparenze e API standard. */
    if (!mrt_only) {
        const D3D_SHADER_MACRO opaque_defs[] = { {"RECT_OPAQUE_NO_AA", "1"}, {NULL, NULL} };
        hr = PbeD3DCompile(shader, shader_bytes,
                        NULL, opaque_defs, NULL, "VSFast", "vs_5_0",
                        D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &vs_op, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = PbeD3DCompile(shader, shader_bytes,
                        NULL, opaque_defs, NULL, "PSRect", "ps_5_0",
                        D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &ps_op, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        pso_desc.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs_op);
        pso_desc.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs_op);
        pso_desc.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps_op);
        pso_desc.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps_op);
    }
    pso_desc.BlendState.RenderTarget[0].BlendEnable = FALSE;
    hr = CreateScenePso(d, &pso_desc, shader, shader_bytes, "VSFast", "PSRect", "vs_5_0", "ps_5_0", &d->fast_pipeline_opaque, &d->fast_pipeline_opaque_mrt, mrt_only);

done:
    if (signature) ID3D10Blob_Release(signature);
    if (errors) ID3D10Blob_Release(errors);
    if (vs) ID3D10Blob_Release(vs);
    if (ps) ID3D10Blob_Release(ps);
    if (vs_op) ID3D10Blob_Release(vs_op);
    if (ps_op) ID3D10Blob_Release(ps_op);
    return hr;
}

static HRESULT CreatePalettePipeline(DX *d, int mrt_only)
{
    HRESULT hr = S_OK;
    ID3DBlob *signature = NULL, *errors = NULL, *vs = NULL, *ps = NULL;
    ID3DBlob *vs_op = NULL, *ps_op = NULL;
    D3D12_ROOT_PARAMETER params[3];
    D3D12_ROOT_SIGNATURE_DESC rs_desc;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso_desc;
    D3D12_INPUT_ELEMENT_DESC input[3];

    if (!mrt_only) {
        memset(params, 0, sizeof(params));
        params[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        params[0].Constants.ShaderRegister = 0;
        params[0].Constants.RegisterSpace = 0;
        params[0].Constants.Num32BitValues = 12;
        params[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[1].Descriptor.ShaderRegister = 0;
        params[1].Descriptor.RegisterSpace = 0;
        params[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[2].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[2].Descriptor.ShaderRegister = 1;
        params[2].Descriptor.RegisterSpace = 0;
        params[2].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        memset(&rs_desc, 0, sizeof(rs_desc));
        rs_desc.NumParameters = 3;
        rs_desc.pParameters = params;
        rs_desc.Flags = D3D12_ROOT_SIGNATURE_FLAG_ALLOW_INPUT_ASSEMBLER_INPUT_LAYOUT;
        hr = D3D12SerializeRootSignature(&rs_desc, D3D_ROOT_SIGNATURE_VERSION_1,
                                         &signature, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = ID3D12Device_CreateRootSignature(d->device, 0,
                ID3D10Blob_GetBufferPointer(signature), ID3D10Blob_GetBufferSize(signature),
                &IID_ID3D12RootSignature, (void **)&d->palette_root_signature);
        if (FAILED(hr)) goto done;

        hr = PbeD3DCompile(HLSL_RECT_FAST_XY_PALETTE,
                        sizeof(HLSL_RECT_FAST_XY_PALETTE) - 1u,
                        NULL, NULL, NULL, "VSFast", "vs_5_0",
                        D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &vs, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = PbeD3DCompile(HLSL_RECT_FAST_XY_PALETTE,
                        sizeof(HLSL_RECT_FAST_XY_PALETTE) - 1u,
                        NULL, NULL, NULL, "PSRect", "ps_5_0",
                        D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &ps, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
    } else if (!d->palette_root_signature) {
        return E_UNEXPECTED;
    }

    memset(input, 0, sizeof(input));
    input[0].SemanticName = "POSITION";
    input[0].Format = DXGI_FORMAT_R32_FLOAT;
    input[0].InputSlot = 0;
    input[0].AlignedByteOffset = 0;
    input[0].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
    input[0].InstanceDataStepRate = 1;
    input[1].SemanticName = "TEXCOORD";
    input[1].SemanticIndex = 0;
    input[1].Format = DXGI_FORMAT_R32_FLOAT;
    input[1].InputSlot = 1;
    input[1].AlignedByteOffset = 0;
    input[1].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
    input[1].InstanceDataStepRate = 1;
    input[2].SemanticName = "TEXCOORD";
    input[2].SemanticIndex = 1;
    input[2].Format = DXGI_FORMAT_R32_FLOAT;
    input[2].InputSlot = 2;
    input[2].AlignedByteOffset = 0;
    input[2].InputSlotClass = D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA;
    input[2].InstanceDataStepRate = 1;

    RectPsoCommon(&pso_desc, d->palette_root_signature);
    pso_desc.InputLayout.pInputElementDescs = input;
    pso_desc.InputLayout.NumElements = 3;
    if (!mrt_only) {
        pso_desc.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
        pso_desc.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
        pso_desc.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
        pso_desc.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    }
    hr = CreateScenePso(d, &pso_desc, HLSL_RECT_FAST_XY_PALETTE, sizeof(HLSL_RECT_FAST_XY_PALETTE)-1u, "VSFast", "PSRect", "vs_5_0", "ps_5_0", &d->palette_pipeline, &d->palette_pipeline_mrt, mrt_only);
    if (FAILED(hr)) goto done;

    if (!mrt_only) {
        const D3D_SHADER_MACRO opaque_defs[] = { {"RECT_OPAQUE_NO_AA", "1"}, {NULL, NULL} };
        hr = PbeD3DCompile(HLSL_RECT_FAST_XY_PALETTE,
                        sizeof(HLSL_RECT_FAST_XY_PALETTE) - 1u,
                        NULL, opaque_defs, NULL, "VSFast", "vs_5_0",
                        D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &vs_op, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = PbeD3DCompile(HLSL_RECT_FAST_XY_PALETTE,
                        sizeof(HLSL_RECT_FAST_XY_PALETTE) - 1u,
                        NULL, opaque_defs, NULL, "PSRect", "ps_5_0",
                        D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &ps_op, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        pso_desc.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs_op);
        pso_desc.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs_op);
        pso_desc.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps_op);
        pso_desc.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps_op);
    }
    pso_desc.BlendState.RenderTarget[0].BlendEnable = FALSE;
    hr = CreateScenePso(d, &pso_desc, HLSL_RECT_FAST_XY_PALETTE, sizeof(HLSL_RECT_FAST_XY_PALETTE)-1u, "VSFast", "PSRect", "vs_5_0", "ps_5_0", &d->palette_pipeline_opaque, &d->palette_pipeline_opaque_mrt, mrt_only);

done:
    if (signature) ID3D10Blob_Release(signature);
    if (errors) ID3D10Blob_Release(errors);
    if (vs) ID3D10Blob_Release(vs);
    if (ps) ID3D10Blob_Release(ps);
    if (vs_op) ID3D10Blob_Release(vs_op);
    if (ps_op) ID3D10Blob_Release(ps_op);
    return hr;
}

static HRESULT CreateProceduralGridPipeline(DX *d, int mrt_only)
{
    HRESULT hr = S_OK;
    ID3DBlob *signature = NULL, *errors = NULL, *vs = NULL, *ps = NULL;
    D3D12_ROOT_PARAMETER params[2];
    D3D12_ROOT_SIGNATURE_DESC rs_desc;
    D3D12_GRAPHICS_PIPELINE_STATE_DESC pso_desc;

    if (!mrt_only) {
        memset(params, 0, sizeof(params));
        params[0].ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS;
        params[0].Constants.ShaderRegister = 0;
        params[0].Constants.RegisterSpace = 0;
        params[0].Constants.Num32BitValues = 18u;
        params[0].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;
        params[1].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[1].Descriptor.ShaderRegister = 0;
        params[1].Descriptor.RegisterSpace = 0;
        params[1].ShaderVisibility = D3D12_SHADER_VISIBILITY_VERTEX;

        memset(&rs_desc, 0, sizeof(rs_desc));
        rs_desc.NumParameters = 2;
        rs_desc.pParameters = params;
        rs_desc.Flags = D3D12_ROOT_SIGNATURE_FLAG_ALLOW_INPUT_ASSEMBLER_INPUT_LAYOUT;
        hr = D3D12SerializeRootSignature(&rs_desc, D3D_ROOT_SIGNATURE_VERSION_1,
                                         &signature, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = ID3D12Device_CreateRootSignature(d->device, 0,
                ID3D10Blob_GetBufferPointer(signature), ID3D10Blob_GetBufferSize(signature),
                &IID_ID3D12RootSignature, (void **)&d->procedural_root_signature);
        if (FAILED(hr)) goto done;

        hr = PbeD3DCompile(HLSL_RECT_PROCEDURAL_GRID,
                        sizeof(HLSL_RECT_PROCEDURAL_GRID) - 1u,
                        NULL, NULL, NULL, "VSFast", "vs_5_0",
                        D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &vs, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
        hr = PbeD3DCompile(HLSL_RECT_PROCEDURAL_GRID,
                        sizeof(HLSL_RECT_PROCEDURAL_GRID) - 1u,
                        NULL, NULL, NULL, "PSRect", "ps_5_0",
                        D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &ps, &errors);
        if (FAILED(hr)) goto done;
        if (errors) { ID3D10Blob_Release(errors); errors = NULL; }
    } else if (!d->procedural_root_signature) {
        return E_UNEXPECTED;
    }

    RectPsoCommon(&pso_desc, d->procedural_root_signature);
    pso_desc.InputLayout.pInputElementDescs = NULL;
    pso_desc.InputLayout.NumElements = 0u;
    if (!mrt_only) {
        pso_desc.VS.pShaderBytecode = ID3D10Blob_GetBufferPointer(vs);
        pso_desc.VS.BytecodeLength = ID3D10Blob_GetBufferSize(vs);
        pso_desc.PS.pShaderBytecode = ID3D10Blob_GetBufferPointer(ps);
        pso_desc.PS.BytecodeLength = ID3D10Blob_GetBufferSize(ps);
    }
    hr = CreateScenePso(d, &pso_desc, HLSL_RECT_PROCEDURAL_GRID, sizeof(HLSL_RECT_PROCEDURAL_GRID)-1u, "VSFast", "PSRect", "vs_5_0", "ps_5_0", &d->procedural_pipeline, &d->procedural_pipeline_mrt, mrt_only);
    if (FAILED(hr)) goto done;

    pso_desc.BlendState.RenderTarget[0].BlendEnable = FALSE;
    hr = CreateScenePso(d, &pso_desc, HLSL_RECT_PROCEDURAL_GRID, sizeof(HLSL_RECT_PROCEDURAL_GRID)-1u, "VSFast", "PSRect", "vs_5_0", "ps_5_0", &d->procedural_pipeline_opaque, &d->procedural_pipeline_opaque_mrt, mrt_only);

done:
    if (signature) ID3D10Blob_Release(signature);
    if (errors) ID3D10Blob_Release(errors);
    if (vs) ID3D10Blob_Release(vs);
    if (ps) ID3D10Blob_Release(ps);
    return hr;
}

static HRESULT CreateRectPipelines(DX *d, int mrt_only)
{
    HRESULT hr = CreatePipeline(d, mrt_only);
    if (FAILED(hr)) return hr;
    hr = CreateFastPipeline(d, mrt_only);
    if (FAILED(hr)) {
        if (!mrt_only) ReleaseRectPipelines(d);
        return hr;
    }
    if (d->rect_format == PBE_RECT_GPU_XY_RGBA8_SOA) {
        hr = CreatePalettePipeline(d, mrt_only);
        if (FAILED(hr)) {
            if (!mrt_only) ReleaseRectPipelines(d);
            return hr;
        }
    }
    /* La PSO procedurale MAX viene creata lazy solo quando viene richiesta:
       la corsia NORMAL non paga memoria o tempo di inizializzazione extra. */
    return S_OK;
}

static void ReleaseRectPipelines(DX *d)
{
    ReleaseBlendPsos(d->pipeline_blend, d->pipeline_blend_mrt);
    if (d->pipeline) { ID3D12PipelineState_Release(d->pipeline); d->pipeline = NULL; }
    if (d->pipeline_mrt) { ID3D12PipelineState_Release(d->pipeline_mrt); d->pipeline_mrt = NULL; }
    if (d->root_signature) { ID3D12RootSignature_Release(d->root_signature); d->root_signature = NULL; }
    ReleaseBlendPsos(d->fast_pipeline_blend, d->fast_pipeline_blend_mrt);
    if (d->fast_pipeline) { ID3D12PipelineState_Release(d->fast_pipeline); d->fast_pipeline = NULL; }
    if (d->fast_pipeline_mrt) { ID3D12PipelineState_Release(d->fast_pipeline_mrt); d->fast_pipeline_mrt = NULL; }
    if (d->fast_pipeline_opaque) { ID3D12PipelineState_Release(d->fast_pipeline_opaque); d->fast_pipeline_opaque = NULL; }
    if (d->fast_pipeline_opaque_mrt) { ID3D12PipelineState_Release(d->fast_pipeline_opaque_mrt); d->fast_pipeline_opaque_mrt = NULL; }
    if (d->fast_root_signature) { ID3D12RootSignature_Release(d->fast_root_signature); d->fast_root_signature = NULL; }
    if (d->palette_pipeline) { ID3D12PipelineState_Release(d->palette_pipeline); d->palette_pipeline = NULL; }
    if (d->palette_pipeline_mrt) { ID3D12PipelineState_Release(d->palette_pipeline_mrt); d->palette_pipeline_mrt = NULL; }
    if (d->palette_pipeline_opaque) { ID3D12PipelineState_Release(d->palette_pipeline_opaque); d->palette_pipeline_opaque = NULL; }
    if (d->palette_pipeline_opaque_mrt) { ID3D12PipelineState_Release(d->palette_pipeline_opaque_mrt); d->palette_pipeline_opaque_mrt = NULL; }
    if (d->palette_root_signature) { ID3D12RootSignature_Release(d->palette_root_signature); d->palette_root_signature = NULL; }
    if (d->procedural_pipeline) { ID3D12PipelineState_Release(d->procedural_pipeline); d->procedural_pipeline = NULL; }
    if (d->procedural_pipeline_mrt) { ID3D12PipelineState_Release(d->procedural_pipeline_mrt); d->procedural_pipeline_mrt = NULL; }
    if (d->procedural_pipeline_opaque) { ID3D12PipelineState_Release(d->procedural_pipeline_opaque); d->procedural_pipeline_opaque = NULL; }
    if (d->procedural_pipeline_opaque_mrt) { ID3D12PipelineState_Release(d->procedural_pipeline_opaque_mrt); d->procedural_pipeline_opaque_mrt = NULL; }
    if (d->procedural_root_signature) { ID3D12RootSignature_Release(d->procedural_root_signature); d->procedural_root_signature = NULL; }
    if (d->extrude_pipeline) { ID3D12PipelineState_Release(d->extrude_pipeline); d->extrude_pipeline = NULL; }
    if (d->extrude_pipeline_mrt) { ID3D12PipelineState_Release(d->extrude_pipeline_mrt); d->extrude_pipeline_mrt = NULL; }
    if (d->extrude_root) { ID3D12RootSignature_Release(d->extrude_root); d->extrude_root = NULL; }
}

/* No fences needed: original PSOs/resources are not replaced. Only creates
   missing MRT PSOs directly on `d`, sharing its existing root signatures. */
static void ReleaseMaterialMrtPipelines(DX *d)
{
#define PBE_RELEASE_MRT(field) do { if (d->field) { ID3D12PipelineState_Release(d->field); d->field = NULL; } } while (0)
    PBE_RELEASE_MRT(pipeline_mrt);
    PBE_RELEASE_MRT(fast_pipeline_mrt);
    PBE_RELEASE_MRT(fast_pipeline_opaque_mrt);
    PBE_RELEASE_MRT(palette_pipeline_mrt);
    PBE_RELEASE_MRT(palette_pipeline_opaque_mrt);
    PBE_RELEASE_MRT(procedural_pipeline_mrt);
    PBE_RELEASE_MRT(procedural_pipeline_opaque_mrt);
    PBE_RELEASE_MRT(text_pipeline_mrt);
    PBE_RELEASE_MRT(line_pipeline_mrt);
    PBE_RELEASE_MRT(sprite_fast_pipeline_mrt);
    PBE_RELEASE_MRT(sprite_pipeline_mrt);
    PBE_RELEASE_MRT(extrude_pipeline_mrt);
    PBE_RELEASE_MRT(text_extrude_pipeline_mrt);
    PBE_RELEASE_MRT(sprite_extrude_pipeline_mrt);
    PBE_RELEASE_MRT(line_extrude_pipeline_mrt);
    PBE_RELEASE_MRT(particle_pipeline_mrt);
    ReleaseBlendMrtPsos(d->pipeline_blend_mrt);
    ReleaseBlendMrtPsos(d->fast_pipeline_blend_mrt);
    ReleaseBlendMrtPsos(d->text_pipeline_blend_mrt);
    ReleaseBlendMrtPsos(d->line_pipeline_blend_mrt);
    ReleaseBlendMrtPsos(d->sprite_fast_pipeline_blend_mrt);
    ReleaseBlendMrtPsos(d->sprite_pipeline_blend_mrt);
    ReleaseBlendMrtPsos(d->particle_pipeline_blend_mrt);
#undef PBE_RELEASE_MRT
}

static HRESULT EnsureMaterialPipelines(DX *d)
{
    HRESULT hr = S_OK;
    int had_pipeline_mrt, had_fast_mrt, had_fast_opaque_mrt;
    int had_palette_mrt, had_palette_opaque_mrt;
    int had_text_mrt, had_line_mrt, had_sprite_fast_mrt, had_sprite_mrt;
    int had_proc_mrt, had_proc_opaque_mrt, had_extrude_mrt;
    int had_text_ext_mrt, had_sprite_ext_mrt, had_line_ext_mrt;
    const int normal_mode = d->sprite_normal_maps_active ? 1 : 0;
    if (d->material_mrt_normal_mode >= 0 &&
        d->material_mrt_normal_mode != normal_mode) {
        if (!WaitAll(d)) {
            HRESULT e = GetLastHRESULT(d);
            return FAILED(e) ? e : E_FAIL;
        }
        ReleaseMaterialMrtPipelines(d);
        d->material_mrt_normal_mode = -1;
    }
    if (d->pipeline_mrt && d->text_pipeline_mrt && d->line_pipeline_mrt &&
        (!d->sprite_pipelines_ready || d->sprite_pipeline_mrt) &&
        (!d->procedural_pipeline || d->procedural_pipeline_mrt) &&
        (!d->extrude_pipeline || d->extrude_pipeline_mrt) &&
        (!d->text_extrude_pipeline || d->text_extrude_pipeline_mrt) &&
        (!d->sprite_extrude_pipeline || d->sprite_extrude_pipeline_mrt) &&
        (!d->line_extrude_pipeline || d->line_extrude_pipeline_mrt)) {
        d->material_mrt_normal_mode = normal_mode;
        return S_OK;
    }

    had_pipeline_mrt = d->pipeline_mrt != NULL;
    had_fast_mrt = d->fast_pipeline_mrt != NULL;
    had_fast_opaque_mrt = d->fast_pipeline_opaque_mrt != NULL;
    had_palette_mrt = d->palette_pipeline_mrt != NULL;
    had_palette_opaque_mrt = d->palette_pipeline_opaque_mrt != NULL;
    had_text_mrt = d->text_pipeline_mrt != NULL;
    had_line_mrt = d->line_pipeline_mrt != NULL;
    had_sprite_fast_mrt = d->sprite_fast_pipeline_mrt != NULL;
    had_sprite_mrt = d->sprite_pipeline_mrt != NULL;
    had_proc_mrt = d->procedural_pipeline_mrt != NULL;
    had_proc_opaque_mrt = d->procedural_pipeline_opaque_mrt != NULL;
    had_extrude_mrt = d->extrude_pipeline_mrt != NULL;
    had_text_ext_mrt = d->text_extrude_pipeline_mrt != NULL;
    had_sprite_ext_mrt = d->sprite_extrude_pipeline_mrt != NULL;
    had_line_ext_mrt = d->line_extrude_pipeline_mrt != NULL;

    if (!d->pipeline_mrt) hr = CreateRectPipelines(d, 1);
    if (SUCCEEDED(hr) && !d->text_pipeline_mrt) hr = CreateTextPipeline(d, 1);
    if (SUCCEEDED(hr) && !d->line_pipeline_mrt) hr = CreateLinePipeline(d, 1);
    if (SUCCEEDED(hr) && d->sprite_pipelines_ready && !d->sprite_pipeline_mrt)
        hr = CreateSpriteShadersTier(d, d->sprite_tier_mode, 1);
    if (SUCCEEDED(hr) && d->procedural_pipeline && !d->procedural_pipeline_mrt)
        hr = CreateProceduralGridPipeline(d, 1);
    if (SUCCEEDED(hr) && d->extrude_pipeline && !d->extrude_pipeline_mrt)
        hr = CreateRectExtrudePipeline(d, 1);
    if (SUCCEEDED(hr) && d->text_extrude_pipeline && !d->text_extrude_pipeline_mrt)
        hr = CreateTextExtrudePipeline(d, 1);
    if (SUCCEEDED(hr) && d->sprite_extrude_pipeline && !d->sprite_extrude_pipeline_mrt)
        hr = CreateSpriteExtrudePipeline(d, d->sprite_tier_mode, 1);
    if (SUCCEEDED(hr) && d->line_extrude_pipeline && !d->line_extrude_pipeline_mrt)
        hr = CreateLineExtrudePipeline(d, 1);
    if (SUCCEEDED(hr) && d->particle_pipeline && !d->particle_pipeline_mrt)
        hr = CreateParticlePipeline(d, 1);

    if (FAILED(hr)) {
        if (!had_pipeline_mrt && d->pipeline_mrt) { ID3D12PipelineState_Release(d->pipeline_mrt); d->pipeline_mrt = NULL; }
        if (!had_fast_mrt && d->fast_pipeline_mrt) { ID3D12PipelineState_Release(d->fast_pipeline_mrt); d->fast_pipeline_mrt = NULL; }
        if (!had_fast_opaque_mrt && d->fast_pipeline_opaque_mrt) { ID3D12PipelineState_Release(d->fast_pipeline_opaque_mrt); d->fast_pipeline_opaque_mrt = NULL; }
        if (!had_palette_mrt && d->palette_pipeline_mrt) { ID3D12PipelineState_Release(d->palette_pipeline_mrt); d->palette_pipeline_mrt = NULL; }
        if (!had_palette_opaque_mrt && d->palette_pipeline_opaque_mrt) { ID3D12PipelineState_Release(d->palette_pipeline_opaque_mrt); d->palette_pipeline_opaque_mrt = NULL; }
        if (!had_text_mrt && d->text_pipeline_mrt) { ID3D12PipelineState_Release(d->text_pipeline_mrt); d->text_pipeline_mrt = NULL; }
        if (!had_line_mrt && d->line_pipeline_mrt) { ID3D12PipelineState_Release(d->line_pipeline_mrt); d->line_pipeline_mrt = NULL; }
        if (!had_sprite_fast_mrt && d->sprite_fast_pipeline_mrt) { ID3D12PipelineState_Release(d->sprite_fast_pipeline_mrt); d->sprite_fast_pipeline_mrt = NULL; }
        if (!had_sprite_mrt && d->sprite_pipeline_mrt) { ID3D12PipelineState_Release(d->sprite_pipeline_mrt); d->sprite_pipeline_mrt = NULL; }
        if (!had_proc_mrt && d->procedural_pipeline_mrt) { ID3D12PipelineState_Release(d->procedural_pipeline_mrt); d->procedural_pipeline_mrt = NULL; }
        if (!had_proc_opaque_mrt && d->procedural_pipeline_opaque_mrt) { ID3D12PipelineState_Release(d->procedural_pipeline_opaque_mrt); d->procedural_pipeline_opaque_mrt = NULL; }
        if (!had_extrude_mrt && d->extrude_pipeline_mrt) { ID3D12PipelineState_Release(d->extrude_pipeline_mrt); d->extrude_pipeline_mrt = NULL; }
        if (!had_text_ext_mrt && d->text_extrude_pipeline_mrt) { ID3D12PipelineState_Release(d->text_extrude_pipeline_mrt); d->text_extrude_pipeline_mrt = NULL; }
        if (!had_sprite_ext_mrt && d->sprite_extrude_pipeline_mrt) { ID3D12PipelineState_Release(d->sprite_extrude_pipeline_mrt); d->sprite_extrude_pipeline_mrt = NULL; }
        if (!had_line_ext_mrt && d->line_extrude_pipeline_mrt) { ID3D12PipelineState_Release(d->line_extrude_pipeline_mrt); d->line_extrude_pipeline_mrt = NULL; }
    }
    if (SUCCEEDED(hr)) d->material_mrt_normal_mode = normal_mode;
    return hr;
}

/*
 * Sceglie la GPU piu' potente (discreta su portatili ibridi) invece
 * dell'adattatore predefinito di Windows, che per un processo python.exe e'
 * spesso la iGPU a basso consumo. Salta gli adattatori software e controlla
 * che supportino D3D12. Ritorna NULL se IDXGIFactory6 non c'e' (Windows < 1803)
 * o non si trova nulla: il chiamante usa allora l'adattatore predefinito.
 */
static IDXGIAdapter1 *PickHighPerformanceAdapter(IDXGIFactory4 *factory)
{
    IDXGIFactory6 *f6 = NULL;
    IDXGIAdapter1 *picked = NULL;

    if (FAILED(IDXGIFactory4_QueryInterface(factory, &IID_IDXGIFactory6,
                                            (void **)&f6)) || !f6)
        return NULL;
    for (UINT i = 0; !picked; ++i) {
        IDXGIAdapter1 *a = NULL;
        DXGI_ADAPTER_DESC1 desc;
        if (FAILED(IDXGIFactory6_EnumAdapterByGpuPreference(
                f6, i, DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE,
                &IID_IDXGIAdapter1, (void **)&a)) || !a)
            break;
        if (SUCCEEDED(IDXGIAdapter1_GetDesc1(a, &desc)) &&
            !(desc.Flags & DXGI_ADAPTER_FLAG_SOFTWARE) &&
            SUCCEEDED(D3D12CreateDevice((IUnknown *)a, D3D_FEATURE_LEVEL_11_0,
                                        &IID_ID3D12Device, NULL)))
            picked = a;
        else
            IDXGIAdapter1_Release(a);
    }
    IDXGIFactory6_Release(f6);
    return picked;
}

DX *Dx12Init(HWND win, float r, float g, float b, float a)
{
    DX *d = NULL;
    HRESULT hr = S_OK;
    IDXGIFactory4 *factory = NULL;
    IDXGISwapChain1 *swap1 = NULL;
    IDXGISwapChain2 *swap2 = NULL;
    RECT rc;

    if (InterlockedCompareExchange(&g_init_lock, 1, 0) != 0) {
        InterlockedExchange(&g_last_hresult, (LONG)DXGI_ERROR_INVALID_CALL);
        return NULL;
    }
    if (GetContext()) {
        InterlockedExchange(&g_last_hresult, (LONG)DXGI_ERROR_INVALID_CALL);
        InterlockedExchange(&g_init_lock, 0);
        return NULL;
    }
    if (!IsWindow(win)) {
        InterlockedExchange(&g_last_hresult, (LONG)E_INVALIDARG);
        InterlockedExchange(&g_init_lock, 0);
        return NULL;
    }
    /* La sottoclasse WndProc e il message pump devono appartenere allo stesso
       thread che ha creato la finestra. */
    if (GetWindowThreadProcessId(win, NULL) != GetCurrentThreadId()) {
        InterlockedExchange(&g_last_hresult,
                            (LONG)HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        InterlockedExchange(&g_init_lock, 0);
        return NULL;
    }

    d = (DX *)calloc(1u, sizeof(DX));
    if (!d) {
        InterlockedExchange(&g_last_hresult, (LONG)E_OUTOFMEMORY);
        InterlockedExchange(&g_init_lock, 0);
        return NULL;
    }
    d->win = win;
    d->vsync_enabled = 1;
    d->present_interval = 1u;
    d->present_flags = 0u;
    d->shadow_softness = 8.0f;
    d->reflection_opacity = 0.42f;
    d->reflection_fade = 240.0f;
    d->reflection_tint[0] = 0.82f;
    d->reflection_tint[1] = 0.90f;
    d->reflection_tint[2] = 1.0f;
    d->cam_zoom = 1.0f;
    d->tonemap_exposure = 1.0f;
    d->bloom_threshold = 0.85f;
    d->bloom_intensity = 0.65f;
    d->bloom_radius = 1.0f;
    d->bloom_soft_knee = 0.5f;
    d->time_scale = 1.0f;
    d->color_space = PBE_COLORSPACE_SRGB;
    {
        LARGE_INTEGER qpc_freq;
        if (QueryPerformanceFrequency(&qpc_freq) && qpc_freq.QuadPart > 0)
            d->profile_qpc_frequency = (UINT64)qpc_freq.QuadPart;
    }
    d->window_thread = GetWindowThreadProcessId(win, NULL);

    /* Timer per il limiter FPS: prima prova la modalita' high-resolution
       (Windows 10 1803+), poi il timer waitable standard come fallback. */
    d->fps_timer = CreateWaitableTimerExW(
        NULL, NULL, CREATE_WAITABLE_TIMER_HIGH_RESOLUTION,
        TIMER_MODIFY_STATE | SYNCHRONIZE);
    if (d->fps_timer) {
        d->fps_timer_high_res = 1;
    } else {
        d->fps_timer = CreateWaitableTimerExW(
            NULL, NULL, 0, TIMER_MODIFY_STATE | SYNCHRONIZE);
    }
    d->sc = PbeSceneOpen(Dx12Notify, d);
    if (!d->sc) {
        hr = E_FAIL;
        goto fail;
    }
    d->tx = PbeTextOpen(Dx12TextNotify, d);
    if (!d->tx) {
        hr = E_FAIL;
        goto fail;
    }
    d->sp = PbeSpriteOpen(Dx12TextNotify, d);
    if (!d->sp) {
        hr = E_FAIL;
        goto fail;
    }
    d->ln = PbeLineOpen(Dx12TextNotify, d);
    if (!d->ln) {
        hr = E_FAIL;
        goto fail;
    }
    if (!PbeWorldAttach(Dx12Notify, d)) {
        hr = E_FAIL;
        goto fail;
    }
    if (!PbeMediaAttach(Dx12Notify, d)) {
        hr = E_FAIL;
        goto fail;
    }
    if (PbeParticleOpen(Dx12Notify, d) != PBE_OK) {
        hr = E_FAIL;
        goto fail;
    }
    PbeRectSetWindow(win);
    PbeTextSetWindow(win);
    PbeSpriteSetWindow(win);
    PbeLineSetWindow(win);
    d->clear_color[0] = r; d->clear_color[1] = g;
    d->clear_color[2] = b; d->clear_color[3] = a;
    if (!GetClientRect(win, &rc)) {
        hr = HRESULT_FROM_WIN32(GetLastError());
        goto fail;
    }
    d->minimized = (rc.right <= 0 || rc.bottom <= 0);
    d->width = rc.right > 0 ? (UINT)rc.right : 1u;
    d->height = rc.bottom > 0 ? (UINT)rc.bottom : 1u;
    SetDimensions(d);

    hr = CreateDXGIFactory1(&IID_IDXGIFactory4, (void **)&factory);
    if (FAILED(hr)) goto fail;
    d->swap_flags |= DXGI_SWAP_CHAIN_FLAG_FRAME_LATENCY_WAITABLE_OBJECT;
    {
        IDXGIFactory5 *factory5 = NULL;
        BOOL allow_tearing = FALSE;
        if (SUCCEEDED(IDXGIFactory4_QueryInterface(factory, &IID_IDXGIFactory5,
                                                   (void **)&factory5)) && factory5) {
            if (SUCCEEDED(IDXGIFactory5_CheckFeatureSupport(
                    factory5, DXGI_FEATURE_PRESENT_ALLOW_TEARING,
                    &allow_tearing, sizeof(allow_tearing))) && allow_tearing) {
                d->tearing_supported = 1;
                d->swap_flags |= DXGI_SWAP_CHAIN_FLAG_ALLOW_TEARING;
            }
            IDXGIFactory5_Release(factory5);
        }
    }

    {
        IDXGIAdapter1 *adapter = PickHighPerformanceAdapter(factory);
        hr = D3D12CreateDevice((IUnknown *)adapter, D3D_FEATURE_LEVEL_11_0,
                               &IID_ID3D12Device, (void **)&d->device);
        if (SUCCEEDED(hr) && adapter) {
            (void)IDXGIAdapter1_QueryInterface(adapter, &PBE_IID_IDXGIAdapter3,
                                               (void **)&d->adapter3);
        }
        if (adapter) IDXGIAdapter1_Release(adapter);
        if (FAILED(hr) && adapter)   /* ripiego: adattatore predefinito */
            hr = D3D12CreateDevice(NULL, D3D_FEATURE_LEVEL_11_0,
                                   &IID_ID3D12Device, (void **)&d->device);
        if (SUCCEEDED(hr) && !d->adapter3) {
            LUID luid = ID3D12Device_GetAdapterLuid(d->device);
            (void)IDXGIFactory4_EnumAdapterByLuid(factory, luid, &PBE_IID_IDXGIAdapter3,
                                                  (void **)&d->adapter3);
        }
        if (SUCCEEDED(hr)) {
            D3D12_FEATURE_DATA_D3D12_OPTIONS opts;
            memset(&opts, 0, sizeof(opts));
            if (SUCCEEDED(ID3D12Device_CheckFeatureSupport(d->device,
                    D3D12_FEATURE_D3D12_OPTIONS, &opts, sizeof(opts)))) {
                d->resource_binding_tier = (UINT32)opts.ResourceBindingTier;
            }
        }
    }
    if (FAILED(hr)) goto fail;
    PsoCacheOpen(d);
    D3D12_COMMAND_QUEUE_DESC queue_desc;
    memset(&queue_desc, 0, sizeof(queue_desc));
    queue_desc.Type = D3D12_COMMAND_LIST_TYPE_DIRECT;
    hr = ID3D12Device_CreateCommandQueue(d->device, &queue_desc,
                                         &IID_ID3D12CommandQueue, (void **)&d->queue);
    if (FAILED(hr)) goto fail;

    DXGI_SWAP_CHAIN_DESC1 swap_desc;
    memset(&swap_desc, 0, sizeof(swap_desc));
    swap_desc.Width = d->width;
    swap_desc.Height = d->height;
    swap_desc.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
    swap_desc.SampleDesc.Count = 1;
    swap_desc.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
    swap_desc.BufferCount = BACKBUFFER_COUNT;
    swap_desc.SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD;
    swap_desc.Flags = d->swap_flags;
    /* DXGI_SCALING_NONE: il DWM non ricampiona mai il backbuffer. Con lo
       scaling STRETCH predefinito, qualunque differenza tra dimensione del
       backbuffer e area client (DPI virtualization, resize in corso, cattura)
       fa applicare al compositor un filtro con ringing: i bordi dei rettangoli
       si sporcano di pixel con overshoot/undershoot e il colore non e' piu'
       quello inviato alla GPU. Con NONE ogni pixel scritto e' un pixel mostrato. */
    swap_desc.Scaling = DXGI_SCALING_NONE;
    hr = IDXGIFactory4_CreateSwapChainForHwnd(factory, (IUnknown *)d->queue,
                                               win, &swap_desc, NULL, NULL, &swap1);
    if (SUCCEEDED(hr)) {
        d->swap_scaling_none = 1;
    } else {
        swap_desc.Scaling = DXGI_SCALING_STRETCH;
        hr = IDXGIFactory4_CreateSwapChainForHwnd(factory, (IUnknown *)d->queue,
                                                   win, &swap_desc, NULL, NULL, &swap1);
        d->swap_scaling_none = 0;
    }
    if (FAILED(hr)) goto fail;
    (void)IDXGIFactory4_MakeWindowAssociation(factory, win, DXGI_MWA_NO_ALT_ENTER);
    hr = IDXGISwapChain1_QueryInterface(swap1, &IID_IDXGISwapChain3,
                                        (void **)&d->swapchain);
    if (FAILED(hr)) goto fail;
    if (SUCCEEDED(IDXGISwapChain1_QueryInterface(swap1, &IID_IDXGISwapChain2,
                                                 (void **)&swap2))) {
        d->max_frame_latency = 2u;
        (void)IDXGISwapChain2_SetMaximumFrameLatency(swap2, d->max_frame_latency);
        d->frame_wait = IDXGISwapChain2_GetFrameLatencyWaitableObject(swap2);
        IDXGISwapChain2_Release(swap2);
        swap2 = NULL;
    }
    RefreshDisplayTiming(d);
    IDXGISwapChain1_Release(swap1);
    swap1 = NULL;
    IDXGIFactory4_Release(factory);
    factory = NULL;

    D3D12_DESCRIPTOR_HEAP_DESC heap_desc;
    memset(&heap_desc, 0, sizeof(heap_desc));
    heap_desc.Type = D3D12_DESCRIPTOR_HEAP_TYPE_RTV;
    heap_desc.NumDescriptors = BACKBUFFER_COUNT;
    hr = ID3D12Device_CreateDescriptorHeap(d->device, &heap_desc,
                                            &IID_ID3D12DescriptorHeap,
                                            (void **)&d->rtv_heap);
    if (FAILED(hr)) goto fail;
    d->rtv_start = ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->rtv_heap).ptr;
    d->rtv_stride = ID3D12Device_GetDescriptorHandleIncrementSize(
                        d->device, D3D12_DESCRIPTOR_HEAP_TYPE_RTV);
    hr = CreateBackbufferViews(d);
    if (FAILED(hr)) goto fail;

    d->rect_format = PBE_RECT_GPU_RGBA8;
    d->rect_bytes = RECT_RGBA8_BYTES;
    d->uniform_rect_size[0] = 1.0f;
    d->uniform_rect_size[1] = 1.0f;
    hr = CreateRectPipelines(d, 0);
    if (FAILED(hr)) goto fail;
    hr = CreateTextPipeline(d, 0);
    if (FAILED(hr)) goto fail;
    hr = CreateLinePipeline(d, 0);
    if (FAILED(hr)) goto fail;

    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        hr = ID3D12Device_CreateCommandAllocator(d->device, D3D12_COMMAND_LIST_TYPE_DIRECT,
                    &IID_ID3D12CommandAllocator, (void **)&d->frames[i].allocator);
        if (FAILED(hr)) goto fail;
        hr = ID3D12Device_CreateCommandList(d->device, 0, D3D12_COMMAND_LIST_TYPE_DIRECT,
                    d->frames[i].allocator, d->pipeline,
                    &IID_ID3D12GraphicsCommandList, (void **)&d->frames[i].list);
        if (FAILED(hr)) goto fail;
        hr = ID3D12GraphicsCommandList_Close(d->frames[i].list);
        if (FAILED(hr)) goto fail;
    }

    hr = ID3D12Device_CreateFence(d->device, 0, D3D12_FENCE_FLAG_NONE,
                                  &IID_ID3D12Fence, (void **)&d->fence);
    if (FAILED(hr)) goto fail;
    d->fence_event = CreateEventW(NULL, FALSE, FALSE, NULL);
    if (!d->fence_event) {
        hr = HRESULT_FROM_WIN32(GetLastError());
        goto fail;
    }
    /* Installa la subclass sicura comctl32 sopra la WndProc di pbe_window.c
       (rimovibile in qualsiasi ordine anche con overlay Steam/Discord/RTSS). */
    InterlockedExchangePointer((PVOID volatile *)&g_dx, d);
    if (!SetWindowSubclass(win, Dx12SubclassProc, 0x50424531u, (DWORD_PTR)d)) {
        InterlockedExchangePointer((PVOID volatile *)&g_dx, NULL);
        CameraUpdateSharedSnapshot(NULL);
        hr = E_FAIL;
        goto fail;
    }
    d->wndproc_subclassed = 1;

    PbeSceneActivate();
    PbeTextActivate();
    PbeSpriteActivate();
    PbeLineActivate();
    SetLastHRESULT(d, S_OK);
    InterlockedExchange(&g_init_lock, 0);
    return d;

fail:
    if (d && d->wndproc_subclassed && IsWindow(d->win)) {
        (void)RemoveWindowSubclass(d->win, Dx12SubclassProc, 0x50424531u);
        d->wndproc_subclassed = 0;
    }
    if (d && GetContext() == d)
        InterlockedExchangePointer((PVOID volatile *)&g_dx, NULL);
    CameraUpdateSharedSnapshot(NULL);
    if (swap2) IDXGISwapChain2_Release(swap2);
    if (swap1) IDXGISwapChain1_Release(swap1);
    if (factory) IDXGIFactory4_Release(factory);
    InterlockedExchange(&g_last_hresult, (LONG)hr);
    if (d) {
        ReleaseDxResources(d);
        PbeRectSetWindow(NULL);
        PbeTextSetWindow(NULL);
        PbeSpriteSetWindow(NULL);
        PbeLineSetWindow(NULL);
        PbeMediaDetach();
        PbeWorldDetach();
        PbeParticleClose();
        if (d->sc) PbeSceneClose();
        if (d->tx) PbeTextClose();
        if (d->sp) PbeSpriteClose();
        if (d->ln) PbeLineClose();
        free(d);
    }
    InterlockedExchange(&g_init_lock, 0);
    return NULL;
}

/* Il formato si sceglie prima di creare Rect: la pipeline IA e quella
   StructuredBuffer vengono ricreate in modo atomico rispetto al renderer. */
int SetRectFormat(DX *d, UINT32 format)
{
    UINT32 old_format, old_bytes;
    HRESULT hr;
    if (!d || GetContext() != d || format > PBE_RECT_GPU_XY_RGBA8_SOA) {
        InterlockedExchange(&g_last_hresult, (LONG)E_INVALIDARG);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if (InterlockedCompareExchange(&d->loop_running, 0, 0) != 0) {
        SetLastHRESULT(d, DXGI_ERROR_INVALID_CALL);
        return 0;
    }
    /* La corsia procedurale possiede una PSO/root signature separata: il
       formato Rect non puo' essere cambiato dopo averla configurata. */
    if (d->procedural_grid_enabled) {
        SetLastHRESULT(d, DXGI_ERROR_INVALID_CALL);
        return 0;
    }
    if (d->rect_format == format) {
        SetLastHRESULT(d, S_OK);
        return 1;
    }

    EnterCriticalSection(&d->sc->lock);
    if (d->sc->count || d->sc->used || d->sc->render_count) {
        LeaveCriticalSection(&d->sc->lock);
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    LeaveCriticalSection(&d->sc->lock);
    if (!WaitAll(d)) return 0;

    old_format = d->rect_format;
    old_bytes = d->rect_bytes;
    ReleaseRectPipelines(d);
    ReleaseFrameUploads(d);
    ReleaseDynamicGpuBuffers(d);
    d->upload_acquired = 0;

    d->rect_format = format;
    d->rect_bytes = (format == PBE_RECT_GPU_XY_RGBA8 ||
                     format == PBE_RECT_GPU_XY_RGBA8_SOA) ? RECT_XY_RGBA8_BYTES
        : (format == PBE_RECT_GPU_RGBA8 ? RECT_RGBA8_BYTES : RECT_RGBA32_BYTES);
    d->instance_layout_valid = 0;
    d->instance_layout_planar = 0;
    hr = CreateRectPipelines(d, 0);
    if (FAILED(hr)) {
        ReleaseRectPipelines(d);
        d->rect_format = old_format;
        d->rect_bytes = old_bytes;
        (void)CreateRectPipelines(d, 0);
        SetLastHRESULT(d, hr);
        return 0;
    }
    EnterCriticalSection(&d->sc->lock);
    d->sc->palette_gpu_enabled = (format == PBE_RECT_GPU_XY_RGBA8_SOA);
    d->sc->palette_active = 0;
    d->sc->palette_count = 0u;
    LeaveCriticalSection(&d->sc->lock);
    SetLastHRESULT(d, S_OK);
    return 1;
}

/*
 * MAX zero-copy upload: restituisce i tre stream SoA del frame DX12 corrente.
 * Il frame viene prima atteso sul suo fence; Pack* puo' quindi scrivere
 * direttamente nella memoria upload mappata che il vertex shader leggerà.
 * Chiamare questa funzione -> riempire X/Y/RGBA8 -> RectBorrowRangeXYC ->
 * Dx12Draw, senza interporre un altro Draw o ridimensionare la scena.
 * I puntatori sono proprieta' di DX12 e non vanno liberati.
 */
int AcquireRectUpload(DX *d, float **out_x, float **out_y, uint32_t **out_rgba8)
{
    UINT32 required;
    int resized = 0;
    HRESULT hr;
    FrameResources *frame;
    UINT64 plane_bytes;

    if (!d || GetContext() != d || !out_x || !out_y || !out_rgba8 ||
        d->rect_format != PBE_RECT_GPU_XY_RGBA8_SOA) {
        InterlockedExchange(&g_last_hresult, (LONG)E_INVALIDARG);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if (InterlockedCompareExchange(&d->loop_running, 0, 0) != 0) {
        SetLastHRESULT(d, DXGI_ERROR_INVALID_CALL);
        return 0;
    }

    /* Nuova acquisizione: eventuali upload heap vengono dimensionati qui
       prima di esporre i puntatori. Il resize della swap chain non li modifica. */
    d->upload_acquired = 0;

    EnterCriticalSection(&d->sc->lock);
    required = d->sc->used;
    if (!required || !d->sc->palette_gpu_enabled ||
        d->sc->used != d->sc->count ||
        d->sc->render_count != d->sc->used ||
        d->sc->render_used != d->sc->used ||
        !d->sc->render_order_identity || d->sc->moving_count ||
        InterlockedCompareExchange(&d->sc->collider_active, 0, 0)) {
        LeaveCriticalSection(&d->sc->lock);
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    LeaveCriticalSection(&d->sc->lock);

    /* Riserva una volta la capacita' necessaria. Normalmente il primo Draw
       l'ha gia' allocata; questo rende il percorso MAX autonomo anche al primo uso. */
    if (!d->upload_acquired) {
        UINT64 capacity_start = d->profile_enabled ? ProfileCounter() : 0u;
        hr = EnsureGpuCapacity(d, required, 0u, &resized);
        if (d->profile_enabled)
            d->profile_capacity_ns = ProfileTicksToNs(d, ProfileCounter() - capacity_start);
        if (FAILED(hr)) {
            SetLastHRESULT(d, hr);
            return 0;
        }
    } else if (d->upload_frame_index != d->frame_index ||
               d->upload_capacity != d->gpu_instance_capacity ||
               d->upload_count != required) {
        d->upload_acquired = 0;
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }

    frame = &d->frames[d->frame_index];
    if (!d->upload_acquired) {
        UINT64 wait_start = d->profile_enabled ? ProfileCounter() : 0u;
        int wait_ok = WaitFence(d, frame->fence_value);
        if (d->profile_enabled)
            d->profile_acquire_wait_ns = ProfileTicksToNs(d, ProfileCounter() - wait_start);
        if (!wait_ok) return 0;
    }
    if (!frame->mapped || !d->gpu_instance_capacity || required > d->gpu_instance_capacity) {
        SetLastHRESULT(d, E_OUTOFMEMORY);
        return 0;
    }

    plane_bytes = (UINT64)d->gpu_instance_capacity * sizeof(float);
    *out_x = (float *)frame->mapped;
    *out_y = (float *)(frame->mapped + plane_bytes);
    *out_rgba8 = (uint32_t *)(frame->mapped + plane_bytes * 2u);
    d->upload_acquired = 1;
    d->upload_frame_index = d->frame_index;
    d->upload_capacity = d->gpu_instance_capacity;
    d->upload_count = required;
    SetLastHRESULT(d, S_OK);
    return 1;
}

/* MAX procedurale per griglie dense: palette caricata una volta; per frame
   la GPU ricava coordinate e indice colore da SV_InstanceID. Nessun upload XY/RGBA. */
int Dx12SetProceduralGrid(DX *d, uint32_t count, uint32_t cols,
                          float x0, float y0, float tile_w, float tile_h,
                          const uint32_t *palette, uint32_t palette_count)
{
    HRESULT hr;
    if (!d || GetContext() != d || !count || !cols || !palette ||
        !palette_count || palette_count > UINT32_MAX / sizeof(uint32_t) ||
        !(tile_w > 0.0f) || !(tile_h > 0.0f) ||
        !isfinite(x0) || !isfinite(y0) || !isfinite(tile_w) || !isfinite(tile_h)) {
        if (d) SetLastHRESULT(d, E_INVALIDARG);
        else InterlockedExchange(&g_last_hresult, (LONG)E_INVALIDARG);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread ||
        InterlockedCompareExchange(&d->loop_running, 0, 0) != 0) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    /* Non nascondere una scena Rect esistente: questa e' una corsia MAX
       alternativa, dedicata alla griglia procedurale, non un overlay implicito. */
    EnterCriticalSection(&d->sc->lock);
    {
        const int scene_empty = d->sc->count == 0u && d->sc->used == 0u;
        LeaveCriticalSection(&d->sc->lock);
        if (!scene_empty) {
            SetLastHRESULT(d, E_INVALIDARG);
            return 0;
        }
    }
    if (!d->procedural_root_signature || !d->procedural_pipeline ||
        !d->procedural_pipeline_opaque) {
        hr = CreateProceduralGridPipeline(d, 0);
        if (FAILED(hr)) {
            if (d->procedural_pipeline) {
                ID3D12PipelineState_Release(d->procedural_pipeline);
    if (d->procedural_pipeline_mrt) { ID3D12PipelineState_Release(d->procedural_pipeline_mrt); d->procedural_pipeline_mrt = NULL; }
                d->procedural_pipeline = NULL;
            }
            if (d->procedural_pipeline_opaque) {
                ID3D12PipelineState_Release(d->procedural_pipeline_opaque);
    if (d->procedural_pipeline_opaque_mrt) { ID3D12PipelineState_Release(d->procedural_pipeline_opaque_mrt); d->procedural_pipeline_opaque_mrt = NULL; }
                d->procedural_pipeline_opaque = NULL;
            }
            if (d->procedural_root_signature) {
                ID3D12RootSignature_Release(d->procedural_root_signature);
                d->procedural_root_signature = NULL;
            }
            SetLastHRESULT(d, hr);
            return 0;
        }
    }
    if (!WaitAll(d)) return 0;
    if (palette_count > d->procedural_palette_cap) {
        UINT32 cap = d->procedural_palette_cap ? d->procedural_palette_cap : 64u;
        UINT32 *np;
        while (cap < palette_count) {
            if (cap > UINT32_MAX / 2u) { cap = palette_count; break; }
            cap *= 2u;
        }
        if (cap > UINT32_MAX / sizeof(uint32_t)) {
            SetLastHRESULT(d, E_OUTOFMEMORY);
            return 0;
        }
        np = (UINT32 *)realloc(d->procedural_palette, (size_t)cap * sizeof(uint32_t));
        if (!np) {
            SetLastHRESULT(d, E_OUTOFMEMORY);
            return 0;
        }
        d->procedural_palette = np;
        d->procedural_palette_cap = cap;
    }
    if (palette_count > d->procedural_palette_gpu_cap || !d->procedural_palette_buf) {
        D3D12_RANGE no_read = {0, 0};
        UINT32 gcap = d->procedural_palette_gpu_cap ? d->procedural_palette_gpu_cap : 64u;
        ID3D12Resource *nb = NULL;
        uint8_t *nm = NULL;
        while (gcap < palette_count) {
            if (gcap > UINT32_MAX / 2u) { gcap = palette_count; break; }
            gcap *= 2u;
        }
        hr = CreateBufferResource(d, (UINT64)gcap * sizeof(uint32_t),
                                  D3D12_HEAP_TYPE_UPLOAD,
                                  D3D12_RESOURCE_STATE_GENERIC_READ, &nb);
        if (FAILED(hr)) { SetLastHRESULT(d, hr); return 0; }
        hr = ID3D12Resource_Map(nb, 0, &no_read, (void **)&nm);
        if (FAILED(hr)) {
            ID3D12Resource_Release(nb);
            SetLastHRESULT(d, hr);
            return 0;
        }
        if (d->procedural_palette_buf) {
            if (d->procedural_palette_mapped)
                ID3D12Resource_Unmap(d->procedural_palette_buf, 0, NULL);
            ID3D12Resource_Release(d->procedural_palette_buf);
        }
        d->procedural_palette_buf = nb;
        d->procedural_palette_mapped = nm;
        d->procedural_palette_gpu_cap = gcap;
    }
    memcpy(d->procedural_palette, palette, (size_t)palette_count * sizeof(uint32_t));
    memcpy(d->procedural_palette_mapped, palette, (size_t)palette_count * sizeof(uint32_t));
    d->procedural_count = count;
    d->procedural_cols = cols;
    d->procedural_palette_count = palette_count;
    d->procedural_origin[0] = x0;
    d->procedural_origin[1] = y0;
    d->procedural_size[0] = tile_w;
    d->procedural_size[1] = tile_h;
    d->procedural_offset[0] = 0.0f;
    d->procedural_offset[1] = 0.0f;
    d->procedural_grid_enabled = 1;
    SetLastHRESULT(d, S_OK);
    return 1;
}

int Dx12DrawProceduralGrid(DX *d, float offset_x, float offset_y)
{
    int ok;
    if (!d || GetContext() != d || !d->procedural_grid_enabled ||
        !isfinite(offset_x) || !isfinite(offset_y)) {
        if (d) SetLastHRESULT(d, E_INVALIDARG);
        else InterlockedExchange(&g_last_hresult, (LONG)E_INVALIDARG);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread ||
        InterlockedCompareExchange(&d->loop_running, 0, 0) != 0) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    d->procedural_offset[0] = offset_x;
    d->procedural_offset[1] = offset_y;
    d->procedural_draw_active = 1;
    ok = Render(d, 1);
    d->procedural_draw_active = 0;
    if (ok) SetLastHRESULT(d, S_OK);
    return ok;
}

/* MAX in una sola chiamata: aggiorna due stream SoA partendo da coordinate
   base precalcolate, cicla la palette RGBA8 direttamente nell'upload heap e
   registra il borrow. Internamente esegue Acquire -> Pack -> Borrow; Python
   deve solo chiamare questa funzione e poi Dx12Draw. Nessun loop per elemento,
   nessun buffer temporaneo e nessuna copia CPU aggiuntiva. */
int Dx12PackRectFrameXYC(DX *d, int32_t first_id, uint32_t count,
                         const float *base_x, const float *base_y,
                         const uint32_t *palette, uint32_t palette_count,
                         float offset_x, float offset_y)
{
    float *out_x = NULL, *out_y = NULL;
    uint32_t *out_rgba8 = NULL;
    int rc;
    if (d && d->profile_enabled) {
        d->profile_capacity_ns = 0u;
        d->profile_acquire_wait_ns = 0u;
        d->profile_xy_ns = 0u;
        d->profile_color_ns = 0u;
        d->profile_borrow_ns = 0u;
    }
    if (!d || !base_x || !base_y || !palette || !count || !palette_count ||
        count > INT32_MAX) {
        if (d) SetLastHRESULT(d, E_INVALIDARG);
        else InterlockedExchange(&g_last_hresult, (LONG)E_INVALIDARG);
        return 0;
    }
    if (!AcquireRectUpload(d, &out_x, &out_y, &out_rgba8)) return 0;
    /* Acquire restituisce lo slot dimensionato per la scena corrente: prima
       di scrivere il chiamante deve passare ESATTAMENTE quel numero di Rect. */
    if (count != d->upload_count || count > d->upload_capacity) {
        d->upload_acquired = 0;
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }

    {
        UINT64 stage_start = d->profile_enabled ? ProfileCounter() : 0u;
        rc = PackOffsetXY(out_x, out_y, base_x, base_y, count, offset_x, offset_y);
        if (d->profile_enabled)
            d->profile_xy_ns = ProfileTicksToNs(d, ProfileCounter() - stage_start);
    }
    if (rc != PBE_OK) {
        d->upload_acquired = 0;
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    {
        UINT64 stage_start = d->profile_enabled ? ProfileCounter() : 0u;
        rc = PackTileDirect(out_rgba8, count, palette, palette_count, sizeof(uint32_t));
        if (d->profile_enabled)
            d->profile_color_ns = ProfileTicksToNs(d, ProfileCounter() - stage_start);
    }
    if (rc != PBE_OK) {
        d->upload_acquired = 0;
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    {
        UINT64 stage_start = d->profile_enabled ? ProfileCounter() : 0u;
        rc = RectBorrowRangeXYC(first_id, count, out_x, out_y, out_rgba8);
        if (d->profile_enabled)
            d->profile_borrow_ns = ProfileTicksToNs(d, ProfileCounter() - stage_start);
    }
    if (rc != (int)count) {
        d->upload_acquired = 0;
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    SetLastHRESULT(d, S_OK);
    return rc;
}

/* Layout XY_RGBA8: tutte le istanze condividono questa dimensione. Il dato
   viene passato come root constants, perciò non occupa byte nel buffer Rect. */
int SetRectUniformSize(DX *d, float w, float h)
{
    int changed;
    if (!d || GetContext() != d || !(w > 0.0f) || !(h > 0.0f) ||
        w > FLT_MAX || h > FLT_MAX ||
        (d->rect_format != PBE_RECT_GPU_XY_RGBA8 &&
         d->rect_format != PBE_RECT_GPU_XY_RGBA8_SOA)) {
        InterlockedExchange(&g_last_hresult, (LONG)E_INVALIDARG);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }

    EnterCriticalSection(&d->sc->lock);
    for (UINT32 i = 0; i < d->sc->used; ++i) {
        if (d->sc->scene.order_pos[i] == EMPTY_SLOT ||
            d->sc->scene.internal[i]) continue;
        if (d->sc->scene.w[i] != w || d->sc->scene.h[i] != h) {
            LeaveCriticalSection(&d->sc->lock);
            SetLastHRESULT(d, E_INVALIDARG);
            return 0;
        }
    }

    changed = d->uniform_rect_size[0] != w || d->uniform_rect_size[1] != h;
    d->uniform_rect_size[0] = w;
    d->uniform_rect_size[1] = h;
    d->uniform_size_version = d->sc->size_version;
    d->uniform_size_valid = 1;
    if (changed) d->sc->render_pending = 1;
    LeaveCriticalSection(&d->sc->lock);

    if (changed) WakeLoop(d);
    SetLastHRESULT(d, S_OK);
    return 1;
}

UINT32 RectGpuBytes(DX *d)
{
    if (!d || GetContext() != d) return 0u;
    return d->rect_bytes;
}

/* Both API levels use this single renderer-global command. Window-thread
   only, including window-thread event callbacks while Dx12Loop is running.
   First nonzero activation creates the pipeline; later edits reuse it. */
int Dx12SetVignette(DX *d, int enabled, float intensity, float radius,
                    float softness, float r, float g, float b)
{
    HRESULT hr;
    if (!d || GetContext() != d) {
        InterlockedExchange(&g_last_hresult, (LONG)E_INVALIDARG);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if (!VignetteValid(enabled, intensity, radius, softness, r, g, b)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    if (enabled && intensity > 0.0f && !d->vignette_pipeline) {
        hr = CreateVignettePipeline(d);
        if (FAILED(hr)) { SetLastHRESULT(d, hr); return 0; }
    }
    const int changed = d->vignette_enabled != enabled ||
        d->vignette_intensity != intensity || d->vignette_radius != radius ||
        d->vignette_softness != softness || d->vignette_color[0] != r ||
        d->vignette_color[1] != g || d->vignette_color[2] != b;
    d->vignette_enabled = enabled;
    d->vignette_intensity = intensity;
    d->vignette_radius = radius;
    d->vignette_softness = softness;
    d->vignette_color[0] = r;
    d->vignette_color[1] = g;
    d->vignette_color[2] = b;
    if (changed) RequestRender(d);
    SetLastHRESULT(d, S_OK);
    return 1;
}

/* ------------------------------------------------------------------------- */
/* API illuminazione: NORMAL (F* in PBE_DX12.py) e MAX (questi puntatori).   */
/* Stesso archivio, stesse regole: thread della finestra, come la vignetta.  */
/* Le funzioni oggetto restituiscono i codici PBE_* dei widget; i batch il   */
/* numero di luci elaborate. Dx12LastError conserva l'eventuale HRESULT.     */
/* ------------------------------------------------------------------------- */
int Dx12SetLighting(DX *d, int enabled, float r, float g, float b, float ambient)
{
    HRESULT hr;
    if (!d || GetContext() != d) {
        InterlockedExchange(&g_last_hresult, (LONG)E_INVALIDARG);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if (!LightValidAmbient(enabled, r, g, b, ambient)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    if (enabled) {
        if (!d->light_pipeline) {
            hr = CreateLightPipelines(d);
            if (FAILED(hr)) { SetLastHRESULT(d, hr); return 0; }
        }
        hr = EnsureMaterialPipelines(d);
        if (FAILED(hr)) { SetLastHRESULT(d, hr); return 0; }
        /* Errori di memoria GPU subito qui, non al primo frame. */
        hr = EnsureLightTargets(d, enabled && d->sprite_normal_maps_active);
        if (FAILED(hr)) { SetLastHRESULT(d, hr); return 0; }
    }
    const int changed = d->lighting_enabled != enabled ||
        d->ambient_color[0] != r || d->ambient_color[1] != g ||
        d->ambient_color[2] != b || d->ambient_intensity != ambient;
    d->lighting_enabled = enabled;
    d->ambient_color[0] = r;
    d->ambient_color[1] = g;
    d->ambient_color[2] = b;
    d->ambient_intensity = ambient;
    if (!enabled) (void)DropLightNormalTarget(d);
    if (changed) RequestRender(d);
    SetLastHRESULT(d, S_OK);
    return 1;
}

static int EnsureCompositePipeline(DX *d)
{
    if (!d->light_pipeline) {
        HRESULT hr = CreateLightPipelines(d);
        if (FAILED(hr)) { SetLastHRESULT(d, hr); return 0; }
    }
    HRESULT hr = EnsureLightTargets(d,
        d->lighting_enabled && d->sprite_normal_maps_active);
    if (FAILED(hr)) { SetLastHRESULT(d, hr); return 0; }
    return 1;
}

int Dx12SetBloom(DX *d, int enabled, float threshold, float intensity,
                 float radius, float soft_knee)
{
    if (!d || GetContext() != d) {
        InterlockedExchange(&g_last_hresult, (LONG)E_INVALIDARG);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if ((enabled != 0 && enabled != 1) ||
        !isfinite(threshold) || threshold < 0.0f ||
        !isfinite(intensity) || intensity < 0.0f ||
        !isfinite(radius) || radius <= 0.0f ||
        !isfinite(soft_knee) || soft_knee < 0.0f || soft_knee > 1.0f) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    if (enabled) {
        if (!EnsureCompositePipeline(d)) return 0;
        HRESULT hr = CreateBloomPipelines(d);
        if (FAILED(hr)) { SetLastHRESULT(d, hr); return 0; }
        hr = EnsureBloomTargets(d);
        if (FAILED(hr)) { SetLastHRESULT(d, hr); return 0; }
    }
    const int changed = d->bloom_enabled != enabled || d->bloom_threshold != threshold ||
        d->bloom_intensity != intensity || d->bloom_radius != radius ||
        d->bloom_soft_knee != soft_knee;
    d->bloom_enabled = enabled;
    d->bloom_threshold = threshold;
    d->bloom_intensity = intensity;
    d->bloom_radius = radius;
    d->bloom_soft_knee = soft_knee;
    if (changed) {
        EnterCriticalSection(&d->sc->lock);
        d->sc->render_pending = 1;
        LeaveCriticalSection(&d->sc->lock);
        RequestRender(d);
    }
    SetLastHRESULT(d, S_OK);
    return 1;
}

int Dx12SetToneMapping(DX *d, uint32_t mode, float exposure)
{
    if (!d || GetContext() != d) {
        InterlockedExchange(&g_last_hresult, (LONG)E_INVALIDARG);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if (mode > PBE_TONEMAP_ACES || !isfinite(exposure) || exposure <= 0.0f) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    if ((mode != PBE_TONEMAP_NONE || exposure != 1.0f) && !EnsureCompositePipeline(d))
        return 0;
    const int changed = d->tonemap_mode != mode || d->tonemap_exposure != exposure;
    d->tonemap_mode = mode;
    d->tonemap_exposure = exposure;
    if (changed) {
        EnterCriticalSection(&d->sc->lock);
        d->sc->render_pending = 1;
        LeaveCriticalSection(&d->sc->lock);
        RequestRender(d);
    }
    SetLastHRESULT(d, S_OK);
    return 1;
}

int Dx12SetPlanarReflection(DX *d, int enabled, float plane_y, float opacity,
                            float fade_distance, float blur,
                            float tint_r, float tint_g, float tint_b)
{
    if (!d || GetContext() != d || GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if ((enabled != 0 && enabled != 1) || !isfinite(plane_y) || plane_y < 0.0f ||
        !isfinite(opacity) || opacity < 0.0f || opacity > 1.0f ||
        !isfinite(fade_distance) || fade_distance <= 0.0f ||
        !isfinite(blur) || blur < 0.0f || blur > 64.0f ||
        !LightFinite01(tint_r) || !LightFinite01(tint_g) || !LightFinite01(tint_b)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    if (enabled && !EnsureCompositePipeline(d)) return 0;
    const int changed = d->reflection_enabled != enabled || d->reflection_y != plane_y ||
        d->reflection_opacity != opacity || d->reflection_fade != fade_distance ||
        d->reflection_blur != blur || d->reflection_tint[0] != tint_r ||
        d->reflection_tint[1] != tint_g || d->reflection_tint[2] != tint_b;
    d->reflection_enabled = enabled;
    d->reflection_y = plane_y;
    d->reflection_opacity = opacity;
    d->reflection_fade = fade_distance;
    d->reflection_blur = blur;
    d->reflection_tint[0] = tint_r;
    d->reflection_tint[1] = tint_g;
    d->reflection_tint[2] = tint_b;
    if (changed) RequestRender(d);
    SetLastHRESULT(d, S_OK);
    return 1;
}

/* Aggiunge/aggiorna una superficie locale; il rettangolo parte dal bordo piano y. */
int Dx12PlanarReflectionRect(DX *d, int32_t id, float x, float y,
                             float width, float height, float opacity,
                             float fade_distance, float blur,
                             float tint_r, float tint_g, float tint_b)
{
    if (!d || GetContext() != d) return 0;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if (!isfinite(x) || !isfinite(y) || !isfinite(width) || !isfinite(height) ||
        width <= 0.0f || height <= 0.0f || !isfinite(x + width) || !isfinite(y + height) ||
        !ReflectionArgsValid(opacity, fade_distance, blur, tint_r, tint_g, tint_b)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    if (!EnsureCompositePipeline(d)) return 0;
    int created = 0;
    PbeReflectionSurface *s = ReflectionUpsert(d, id, &created);
    if (!s) { SetLastHRESULT(d, E_OUTOFMEMORY); return 0; }
    PbeTrackedBounds *b = &s->bounds;
    const int changed = created || s->oriented || b->attached || !b->visible || b->x != x || b->y != y ||
        b->w != width || b->h != height || s->opacity != opacity || s->fade != fade_distance ||
        s->blur != blur || s->tint[0] != tint_r || s->tint[1] != tint_g || s->tint[2] != tint_b;
    s->oriented = 0; s->panel_attached = 0;
    b->attached = 0; b->visible = 1; b->target_id = 0; b->target_kind = 0u;
    b->rotation = 0.0f;
    b->x = x; b->y = y; b->w = width; b->h = height;
    s->opacity = opacity; s->fade = fade_distance; s->blur = blur;
    s->tint[0] = tint_r; s->tint[1] = tint_g; s->tint[2] = tint_b;
    if (changed) RequestRender(d);
    SetLastHRESULT(d, S_OK);
    return 1;
}

/* Aggancia il rettangolo riflettente ai bounds correnti di Rect/Text/Sprite/GIF. */
int Dx12PlanarReflectionAttach(DX *d, int32_t id, UINT32 kind, int32_t target_id,
                               float opacity, float fade_distance, float blur,
                               float tint_r, float tint_g, float tint_b)
{
    if (!d || GetContext() != d) return 0;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if (kind > PBE_WORLD_LINE ||
        !ReflectionArgsValid(opacity, fade_distance, blur, tint_r, tint_g, tint_b)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    if (!EnsureCompositePipeline(d)) return 0;
    int created = 0;
    PbeReflectionSurface *s = ReflectionUpsert(d, id, &created);
    if (!s) { SetLastHRESULT(d, E_OUTOFMEMORY); return 0; }
    PbeTrackedBounds *b = &s->bounds;
    const uint64_t next_gen = (kind == PBE_WORLD_LINE) ? PbeLineGetGeneration(target_id) : 0u;
    const int changed = created || s->oriented || s->panel_attached || !b->attached || b->target_kind != kind ||
        b->target_id != target_id || b->target_gen != next_gen ||
        s->opacity != opacity || s->fade != fade_distance ||
        s->blur != blur || s->tint[0] != tint_r || s->tint[1] != tint_g || s->tint[2] != tint_b;
    s->oriented = 0; s->panel_attached = 0;
    b->attached = 1; b->visible = 0; b->target_kind = kind; b->target_id = target_id; b->target_gen = next_gen;
    s->opacity = opacity; s->fade = fade_distance; s->blur = blur;
    s->tint[0] = tint_r; s->tint[1] = tint_g; s->tint[2] = tint_b;
    if (changed) RequestRender(d);
    SetLastHRESULT(d, S_OK);
    return 1;
}

/* Pannello locale con bordo orientato e profondita' sul lato positivo della normale. */
int Dx12PlanarReflectionPanel(DX *d, int32_t id, float x0, float y0,
                              float x1, float y1, float depth, float opacity,
                              float fade_distance, float blur,
                              float tint_r, float tint_g, float tint_b)
{
    if (!d || GetContext() != d) return 0;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    const float dx = x1 - x0, dy = y1 - y0;
    const float edge_len = hypotf(dx, dy);
    if (!isfinite(x0) || !isfinite(y0) || !isfinite(x1) || !isfinite(y1) ||
        !isfinite(depth) || depth <= 0.0f || !isfinite(edge_len) || edge_len <= 0.001f ||
        !ReflectionArgsValid(opacity, fade_distance, blur, tint_r, tint_g, tint_b)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    const float nx = -dy / edge_len, ny = dx / edge_len;
    const float x2 = x1 + nx * depth, y2 = y1 + ny * depth;
    const float x3 = x0 + nx * depth, y3 = y0 + ny * depth;
    const float min_x = fminf(fminf(x0, x1), fminf(x2, x3));
    const float min_y = fminf(fminf(y0, y1), fminf(y2, y3));
    const float max_x = fmaxf(fmaxf(x0, x1), fmaxf(x2, x3));
    const float max_y = fmaxf(fmaxf(y0, y1), fmaxf(y2, y3));
    if (!isfinite(x2) || !isfinite(y2) || !isfinite(x3) || !isfinite(y3) ||
        !isfinite(max_x - min_x) || !isfinite(max_y - min_y) ||
        max_x <= min_x || max_y <= min_y) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    if (!EnsureCompositePipeline(d)) return 0;
    int created = 0;
    PbeReflectionSurface *s = ReflectionUpsert(d, id, &created);
    if (!s) { SetLastHRESULT(d, E_OUTOFMEMORY); return 0; }
    PbeTrackedBounds *b = &s->bounds;
    const int changed = created || !s->oriented || b->attached || !b->visible ||
        s->p0[0] != x0 || s->p0[1] != y0 || s->p1[0] != x1 || s->p1[1] != y1 ||
        s->depth != depth || s->opacity != opacity || s->fade != fade_distance ||
        s->blur != blur || s->tint[0] != tint_r || s->tint[1] != tint_g || s->tint[2] != tint_b;
    b->attached = 0; b->visible = 1; b->target_id = 0; b->target_kind = 0u;
    b->rotation = 0.0f;
    b->x = min_x; b->y = min_y; b->w = max_x - min_x; b->h = max_y - min_y;
    s->oriented = 1; s->panel_attached = 0; s->p0[0] = x0; s->p0[1] = y0;
    s->p1[0] = x1; s->p1[1] = y1; s->depth = depth;
    s->opacity = opacity; s->fade = fade_distance; s->blur = blur;
    s->tint[0] = tint_r; s->tint[1] = tint_g; s->tint[2] = tint_b;
    if (changed) RequestRender(d);
    SetLastHRESULT(d, S_OK);
    return 1;
}

/* Pannello inclinato definito nello spazio locale del target; segue posizione,
   dimensione, visibilita' e rotazione Sprite senza aggiornamenti manuali. */
int Dx12PlanarReflectionPanelAttach(DX *d, int32_t id, UINT32 kind, int32_t target_id,
                                    float u0, float v0, float u1, float v1, float depth,
                                    float opacity, float fade_distance, float blur,
                                    float tint_r, float tint_g, float tint_b)
{
    if (!d || GetContext() != d) return 0;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if (kind > PBE_WORLD_LINE || !isfinite(u0) || !isfinite(v0) ||
        !isfinite(u1) || !isfinite(v1) ||
        (u1 - u0) * (u1 - u0) + (v1 - v0) * (v1 - v0) <= 1e-8f ||
        !isfinite(depth) || depth <= 0.0f ||
        !ReflectionArgsValid(opacity, fade_distance, blur, tint_r, tint_g, tint_b)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    if (!EnsureCompositePipeline(d)) return 0;
    int created = 0;
    PbeReflectionSurface *s = ReflectionUpsert(d, id, &created);
    if (!s) { SetLastHRESULT(d, E_OUTOFMEMORY); return 0; }
    PbeTrackedBounds *b = &s->bounds;
    const uint64_t next_gen = (kind == PBE_WORLD_LINE) ? PbeLineGetGeneration(target_id) : 0u;
    const int changed = created || !s->oriented || !s->panel_attached || !b->attached ||
        b->target_kind != kind || b->target_id != target_id || b->target_gen != next_gen ||
        s->local_p0[0] != u0 ||
        s->local_p0[1] != v0 || s->local_p1[0] != u1 || s->local_p1[1] != v1 ||
        s->depth != depth || s->opacity != opacity || s->fade != fade_distance ||
        s->blur != blur || s->tint[0] != tint_r || s->tint[1] != tint_g || s->tint[2] != tint_b;
    b->attached = 1; b->visible = 0; b->target_kind = kind; b->target_id = target_id; b->target_gen = next_gen;
    s->oriented = 1; s->panel_attached = 1;
    s->local_p0[0] = u0; s->local_p0[1] = v0;
    s->local_p1[0] = u1; s->local_p1[1] = v1;
    s->depth = depth; s->opacity = opacity; s->fade = fade_distance; s->blur = blur;
    s->tint[0] = tint_r; s->tint[1] = tint_g; s->tint[2] = tint_b;
    if (changed) RequestRender(d);
    SetLastHRESULT(d, S_OK);
    return 1;
}

int Dx12PlanarReflectionRemove(DX *d, int32_t id)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return PBE_ERR_INVALID_ARG;
    }
    for (UINT32 i = 0; i < d->reflection_count; ++i) {
        if (d->reflection_surfaces[i].id != id) continue;
        const UINT32 last = --d->reflection_count;
        if (i != last) d->reflection_surfaces[i] = d->reflection_surfaces[last];
        RequestRender(d);
        return PBE_OK;
    }
    return PBE_ERR_NOT_FOUND;
}

int Dx12SetShadows(DX *d, int enabled, float softness)
{
    if (!d || GetContext() != d || GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if ((enabled != 0 && enabled != 1) || !isfinite(softness) ||
        softness < 0.0f) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    if (enabled && !EnsureCompositePipeline(d)) return 0;
    const int changed = d->shadows_enabled != enabled || d->shadow_softness != softness;
    d->shadows_enabled = enabled;
    d->shadow_softness = softness;
    if (changed && d->lighting_enabled) RequestRender(d);
    SetLastHRESULT(d, S_OK);
    return 1;
}

static PbeShadowBox *ShadowUpsert(DX *d, int32_t id, int *created)
{
    UINT32 i;
    for (i = 0; i < d->shadow_count; ++i)
        if (d->shadow_boxes[i].id == id) break;
    *created = i == d->shadow_count;
    if (*created) {
        if (d->limit_shadow_blockers && (UINT64)d->shadow_count >= d->limit_shadow_blockers)
            return NULL;
        if (d->shadow_count == d->shadow_capacity) {
            UINT32 cap = d->shadow_capacity ? d->shadow_capacity * 2u : 16u;
            if (cap < d->shadow_capacity) return NULL;
            PbeShadowBox *next = (PbeShadowBox *)realloc(d->shadow_boxes,
                (size_t)cap * sizeof(*next));
            if (!next) return NULL;
            d->shadow_boxes = next;
            d->shadow_capacity = cap;
        }
        memset(&d->shadow_boxes[i], 0, sizeof(d->shadow_boxes[i]));
        d->shadow_boxes[i].id = id;
        ++d->shadow_count;
    }
    return &d->shadow_boxes[i];
}

static PbeReflectionSurface *ReflectionUpsert(DX *d, int32_t id, int *created)
{
    UINT32 i;
    for (i = 0; i < d->reflection_count; ++i)
        if (d->reflection_surfaces[i].id == id) break;
    *created = i == d->reflection_count;
    if (*created) {
        if (d->reflection_count == d->reflection_capacity) {
            UINT32 cap = d->reflection_capacity ? d->reflection_capacity * 2u : 8u;
            if (cap < d->reflection_capacity) return NULL;
            PbeReflectionSurface *next = (PbeReflectionSurface *)realloc(
                d->reflection_surfaces, (size_t)cap * sizeof(*next));
            if (!next) return NULL;
            d->reflection_surfaces = next;
            d->reflection_capacity = cap;
        }
        memset(&d->reflection_surfaces[i], 0, sizeof(d->reflection_surfaces[i]));
        d->reflection_surfaces[i].id = id;
        ++d->reflection_count;
    }
    return &d->reflection_surfaces[i];
}

static int ReflectionArgsValid(float opacity, float fade, float blur,
                               float r, float g, float b)
{
    return isfinite(opacity) && opacity >= 0.0f && opacity <= 1.0f &&
        isfinite(fade) && fade > 0.0f && isfinite(blur) && blur >= 0.0f &&
        LightFinite01(r) && LightFinite01(g) && LightFinite01(b);
}

static void ShadowBoxGeometryFree(PbeShadowBox *box)
{
    if (!box) return;
    free(box->vertices); free(box->contour_counts);
    box->vertices = NULL; box->contour_counts = NULL;
    box->vertex_count = box->contour_count = 0u;
    box->vertices_normalized = 0;
}

static int ShadowPolygonValid(UINT32 vertex_count, const float *xy, int normalized)
{
    if (!xy || vertex_count < 3u || vertex_count > UINT32_MAX / 2u) return 0;
    double area = 0.0;
    for (UINT32 i = 0u; i < vertex_count; ++i) {
        const size_t k = (size_t)i * 2u;
        const UINT32 j = (i + 1u) % vertex_count;
        const size_t nj = (size_t)j * 2u;
        const float x = xy[k], y = xy[k + 1u], nx = xy[nj], ny = xy[nj + 1u];
        if (!isfinite(x) || !isfinite(y) || (normalized &&
            (x < 0.0f || x > 1.0f || y < 0.0f || y > 1.0f))) return 0;
        area += (double)x * ny - (double)nx * y;
    }
    return fabs(area) > 1e-8;
}

static int ShadowPolygonCopy(PbeShadowBox *box, UINT32 vertex_count,
                             const float *xy, int normalized)
{
    float *vertices = NULL;
    UINT32 *counts = (UINT32 *)malloc(sizeof(*counts));
    if (vertex_count > UINT32_MAX / 2u) { free(counts); return 0; }
    vertices = (float *)malloc((size_t)vertex_count * 2u * sizeof(float));
    if (!vertices || !counts) { free(vertices); free(counts); return 0; }
    memcpy(vertices, xy, (size_t)vertex_count * 2u * sizeof(float));
    counts[0] = vertex_count;
    ShadowBoxGeometryFree(box);
    box->vertices = vertices; box->contour_counts = counts;
    box->vertex_count = vertex_count; box->contour_count = 1u;
    box->vertices_normalized = normalized;
    box->alpha_attached = 0;
    return 1;
}

int Dx12ShadowBlocker(DX *d, int32_t id, float x, float y, float width, float height)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return PBE_ERR_INVALID_ARG;
    }
    if (!isfinite(x) || !isfinite(y) || !isfinite(width) || !isfinite(height) ||
        width <= 0.0f || height <= 0.0f || !isfinite(x + width) || !isfinite(y + height))
        return PBE_ERR_INVALID_ARG;
    int created = 0;
    PbeShadowBox *box = ShadowUpsert(d, id, &created);
    if (!box) return PBE_ERR_OUT_OF_MEMORY;
    PbeTrackedBounds *bounds = &box->bounds;
    const int changed = created || box->vertex_count != 0u || box->alpha_attached || bounds->attached || bounds->x != x || bounds->y != y ||
        bounds->w != width || bounds->h != height || !bounds->visible;
    ShadowBoxGeometryFree(box); box->alpha_attached = 0;
    bounds->attached = 0; bounds->target_id = 0; bounds->target_kind = 0u;
    bounds->rotation = 0.0f;
    bounds->visible = 1; bounds->x = x; bounds->y = y; bounds->w = width; bounds->h = height;
    if (changed && d->shadows_enabled && d->lighting_enabled) RequestRender(d);
    return PBE_OK;
}

/* Vertici in coordinate client per un occlusore poligonale statico. */
int Dx12ShadowBlockerPolygon(DX *d, int32_t id, UINT32 vertex_count, const float *xy)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return PBE_ERR_INVALID_ARG;
    }
    if (!ShadowPolygonValid(vertex_count, xy, 0)) return PBE_ERR_INVALID_ARG;
    float min_x = FLT_MAX, min_y = FLT_MAX, max_x = -FLT_MAX, max_y = -FLT_MAX;
    for (UINT32 i = 0; i < vertex_count; ++i) {
        min_x = fminf(min_x, xy[2u * i]); min_y = fminf(min_y, xy[2u * i + 1u]);
        max_x = fmaxf(max_x, xy[2u * i]); max_y = fmaxf(max_y, xy[2u * i + 1u]);
    }
    if (!(max_x > min_x) || !(max_y > min_y) ||
        !isfinite(max_x - min_x) || !isfinite(max_y - min_y)) return PBE_ERR_INVALID_ARG;
    int created = 0;
    PbeShadowBox *box = ShadowUpsert(d, id, &created);
    if (!box) return PBE_ERR_OUT_OF_MEMORY;
    if (!ShadowPolygonCopy(box, vertex_count, xy, 0)) return PBE_ERR_OUT_OF_MEMORY;
    PbeTrackedBounds *b = &box->bounds;
    const int changed = 1;
    b->attached = 0; b->target_id = 0; b->target_kind = 0u; b->rotation = 0.0f;
    b->visible = 1; b->x = min_x; b->y = min_y; b->w = max_x - min_x; b->h = max_y - min_y;
    if (changed && d->shadows_enabled && d->lighting_enabled) RequestRender(d);
    return PBE_OK;
}

/* Vertici normalizzati [0,1] agganciati ai bounds live di Rect/Text/Sprite/GIF/Line. */
int Dx12ShadowBlockerPolygonAttach(DX *d, int32_t id, UINT32 kind, int32_t target_id,
                                   UINT32 vertex_count, const float *xy)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return PBE_ERR_INVALID_ARG;
    }
    if (kind > PBE_WORLD_LINE || !ShadowPolygonValid(vertex_count, xy, 1))
        return PBE_ERR_INVALID_ARG;
    int created = 0;
    PbeShadowBox *box = ShadowUpsert(d, id, &created);
    if (!box) return PBE_ERR_OUT_OF_MEMORY;
    PbeTrackedBounds *b = &box->bounds;
    const uint64_t next_gen = (kind == PBE_WORLD_LINE) ? PbeLineGetGeneration(target_id) : 0u;
    const int changed = created || box->alpha_attached || !b->attached || b->target_kind != kind ||
        b->target_id != target_id || b->target_gen != next_gen || box->vertex_count != vertex_count ||
        !box->vertices || memcmp(box->vertices, xy, (size_t)vertex_count * 2u * sizeof(float)) != 0 ||
        !box->vertices_normalized;
    if (!ShadowPolygonCopy(box, vertex_count, xy, 1)) return PBE_ERR_OUT_OF_MEMORY;
    b->attached = 1; b->visible = 0; b->target_kind = kind; b->target_id = target_id; b->target_gen = next_gen;
    if (changed && d->shadows_enabled && d->lighting_enabled) RequestRender(d);
    return PBE_OK;
}

int Dx12ShadowBlockerAttach(DX *d, int32_t id, UINT32 kind, int32_t target_id)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return PBE_ERR_INVALID_ARG;
    }
    if (kind > PBE_WORLD_LINE) return PBE_ERR_INVALID_ARG;
    int created = 0;
    PbeShadowBox *box = ShadowUpsert(d, id, &created);
    if (!box) return PBE_ERR_OUT_OF_MEMORY;
    PbeTrackedBounds *bounds = &box->bounds;
    const int make_alpha = (kind == PBE_WORLD_SPRITE || kind == PBE_WORLD_LINE);
    const uint64_t next_gen = (kind == PBE_WORLD_LINE) ? PbeLineGetGeneration(target_id) : 0u;
    const int changed = created || box->vertex_count != 0u || box->alpha_attached != make_alpha ||
        !bounds->attached || bounds->target_kind != kind ||
        bounds->target_id != target_id || bounds->target_gen != next_gen;
    ShadowBoxGeometryFree(box);
    box->alpha_attached = make_alpha;
    box->alpha_threshold = 128u;
    bounds->attached = 1; bounds->visible = 0;
    bounds->target_kind = kind; bounds->target_id = target_id; bounds->target_gen = next_gen;
    if (changed && d->shadows_enabled && d->lighting_enabled) RequestRender(d);
    return PBE_OK;
}

int Dx12ShadowBlockerAlphaAttach(DX *d, int32_t id, int32_t target_id, UINT32 threshold)
{
    if (!threshold || threshold > 255u) return PBE_ERR_INVALID_ARG;
    const int rc = Dx12ShadowBlockerAttach(d, id, PBE_WORLD_SPRITE, target_id);
    if (rc != PBE_OK) return rc;
    for (UINT32 i = 0u; i < d->shadow_count; ++i) {
        PbeShadowBox *box = &d->shadow_boxes[i];
        if (box->id != id) continue;
        if (box->alpha_threshold != threshold) {
            box->alpha_threshold = threshold;
            if (d->shadows_enabled && d->lighting_enabled) RequestRender(d);
        }
        return PBE_OK;
    }
    return PBE_ERR_NOT_FOUND;
}

int Dx12ShadowBlockerLineAttach(DX *d, int32_t id, int32_t target_id, UINT32 threshold)
{
    if (!threshold || threshold > 255u) return PBE_ERR_INVALID_ARG;
    const int rc = Dx12ShadowBlockerAttach(d, id, PBE_WORLD_LINE, target_id);
    if (rc != PBE_OK) return rc;
    for (UINT32 i = 0u; i < d->shadow_count; ++i) {
        PbeShadowBox *box = &d->shadow_boxes[i];
        if (box->id != id) continue;
        if (box->alpha_threshold != threshold) {
            box->alpha_threshold = threshold;
            if (d->shadows_enabled && d->lighting_enabled) RequestRender(d);
        }
        return PBE_OK;
    }
    return PBE_ERR_NOT_FOUND;
}

int Dx12ShadowBlockerRemove(DX *d, int32_t id)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return PBE_ERR_INVALID_ARG;
    }
    for (UINT32 i = 0; i < d->shadow_count; ++i) {
        if (d->shadow_boxes[i].id != id) continue;
        const UINT32 last = --d->shadow_count;
        ShadowBoxGeometryFree(&d->shadow_boxes[i]);
        if (i != last) d->shadow_boxes[i] = d->shadow_boxes[last];
        memset(&d->shadow_boxes[last], 0, sizeof(d->shadow_boxes[last]));
        if (d->shadows_enabled && d->lighting_enabled) RequestRender(d);
        return PBE_OK;
    }
    return PBE_ERR_NOT_FOUND;
}

static int LightApiBegin(DX *d)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return PBE_ERR_INVALID_ARG;
    }
    return PBE_OK;
}

/* Un frame nuovo solo se la modifica e' visibile: luci spente non ne chiedono. */
static void LightApiChanged(DX *d, uint64_t version_before)
{
    if (d->lights.version != version_before && d->lighting_enabled) RequestRender(d);
}

#define LIGHT_API_BEGIN(d) \
    int light_rc = LightApiBegin(d); \
    if (light_rc != PBE_OK) return light_rc; \
    const uint64_t light_version = (d)->lights.version
#define LIGHT_API_END(d, call) \
    do { const int light_result = (call); \
         LightApiChanged((d), light_version); return light_result; } while (0)

int Dx12PointLight(DX *d, int32_t id, float x, float y, float radius, float falloff,
                   float r, float g, float b, float intensity)
{
    LIGHT_API_BEGIN(d);
    const float v[PBE_LIGHT_RECORD] = { x, y, radius, falloff, r, g, b, intensity };
    LIGHT_API_END(d, LightCreate(&d->lights, id, v));
}

int Dx12PointLightMove(DX *d, int32_t id, float x, float y)
{
    LIGHT_API_BEGIN(d);
    const float v[2] = { x, y };
    LIGHT_API_END(d, LightUpdate(&d->lights, id, PBE_DATA_POSITION, v, NULL));
}

int Dx12PointLightRadius(DX *d, int32_t id, float radius, float falloff)
{
    LIGHT_API_BEGIN(d);
    const float v[2] = { radius, falloff };
    LIGHT_API_END(d, LightUpdate(&d->lights, id, PBE_DATA_SIZE, v, NULL));
}

int Dx12PointLightColor(DX *d, int32_t id, float r, float g, float b, float intensity)
{
    LIGHT_API_BEGIN(d);
    const float v[4] = { r, g, b, intensity };
    LIGHT_API_END(d, LightUpdate(&d->lights, id, PBE_DATA_COLOR, v, NULL));
}

int Dx12PointLightIntensity(DX *d, int32_t id, float intensity)
{
    LIGHT_API_BEGIN(d);
    const int32_t index = LightFind(&d->lights, id);
    if (index < 0) return PBE_ERR_NOT_FOUND;
    const PbeLight *l = &d->lights.items[index];
    const float v[4] = { l->r, l->g, l->b, intensity };
    LIGHT_API_END(d, LightUpdate(&d->lights, id, PBE_DATA_COLOR, v, NULL));
}

int Dx12PointLightAttach(DX *d, int32_t id, uint32_t kind, int32_t target_id,
                         float offset_x, float offset_y)
{
    LIGHT_API_BEGIN(d);
    const int rc = LightAttach(&d->lights, id, kind, target_id, offset_x, offset_y);
    if (rc == PBE_OK && kind == PBE_WORLD_LINE)
        LightSetTargetGen(&d->lights, id, PbeLineGetGeneration(target_id));
    LIGHT_API_END(d, rc);
}

int Dx12PointLightDetach(DX *d, int32_t id)
{
    LIGHT_API_BEGIN(d);
    LIGHT_API_END(d, LightDetach(&d->lights, id));
}

int Dx12PointLightRemove(DX *d, int32_t id)
{
    LIGHT_API_BEGIN(d);
    LIGHT_API_END(d, LightRemove(&d->lights, id));
}

int Dx12PointLightExists(DX *d, int32_t id)
{
    LIGHT_API_BEGIN(d);
    (void)light_version;
    return LightFind(&d->lights, id) >= 0;
}

int Dx12PointLightBatch(DX *d, const int32_t *ids, UINT32 count, const float *data)
{
    LIGHT_API_BEGIN(d);
    LIGHT_API_END(d, LightCreateBatch(&d->lights, ids, 0, 0, count, data));
}

int Dx12PointLightBatchRange(DX *d, int32_t first_id, UINT32 count, const float *data)
{
    LIGHT_API_BEGIN(d);
    LIGHT_API_END(d, LightCreateBatch(&d->lights, NULL, first_id, 1, count, data));
}

int Dx12PointLightDataBatch(DX *d, const int32_t *ids, UINT32 count, UINT32 mask,
                            const float *data)
{
    LIGHT_API_BEGIN(d);
    LIGHT_API_END(d, LightDataBatch(&d->lights, ids, 0, 0, count, mask, data, NULL));
}

int Dx12PointLightDataBatchRange(DX *d, int32_t first_id, UINT32 count, UINT32 mask,
                                 const float *data)
{
    LIGHT_API_BEGIN(d);
    LIGHT_API_END(d, LightDataBatch(&d->lights, NULL, first_id, 1, count, mask, data, NULL));
}

int Dx12PointLightRemoveBatch(DX *d, const int32_t *ids, UINT32 count)
{
    LIGHT_API_BEGIN(d);
    LIGHT_API_END(d, LightRemoveBatch(&d->lights, ids, count));
}

int Dx12PointLightAttachBatch(DX *d, const int32_t *ids, UINT32 count, uint32_t kind,
                              const int32_t *target_ids, const float *offsets_xy)
{
    LIGHT_API_BEGIN(d);
    const int rc = LightAttachBatch(&d->lights, ids, count, kind, target_ids, offsets_xy);
    if (rc > 0 && kind == PBE_WORLD_LINE) {
        for (uint32_t i = 0u; i < count; ++i)
            LightSetTargetGen(&d->lights, ids[i], PbeLineGetGeneration(target_ids[i]));
    }
    LIGHT_API_END(d, rc);
}

int Dx12PointLightCount(DX *d)
{
    LIGHT_API_BEGIN(d);
    (void)light_version;
    return (int)d->lights.count;
}

int Dx12SpotLight(DX *d, int32_t id, float x, float y, float radius, float falloff,
                  float r, float g, float b, float intensity,
                  float angle_deg, float inner_deg, float outer_deg)
{
    LIGHT_API_BEGIN(d);
    const float v[PBE_LIGHT_RECORD] = { x, y, radius, falloff, r, g, b, intensity };
    LIGHT_API_END(d, LightCreateSpot(&d->lights, id, v, angle_deg, inner_deg, outer_deg));
}

int Dx12SpotLightDirection(DX *d, int32_t id, float angle_deg)
{
    LIGHT_API_BEGIN(d);
    LIGHT_API_END(d, LightSetSpotDirection(&d->lights, id, angle_deg, NULL));
}

int Dx12SpotLightCone(DX *d, int32_t id, float inner_deg, float outer_deg)
{
    LIGHT_API_BEGIN(d);
    LIGHT_API_END(d, LightSetSpotCone(&d->lights, id, inner_deg, outer_deg, NULL));
}

int Dx12SpotLightBatch(DX *d, const int32_t *ids, UINT32 count, const float *data)
{
    LIGHT_API_BEGIN(d);
    LIGHT_API_END(d, LightCreateSpotBatch(&d->lights, ids, 0, 0, count, data));
}

int Dx12SpotLightBatchRange(DX *d, int32_t first_id, UINT32 count, const float *data)
{
    LIGHT_API_BEGIN(d);
    LIGHT_API_END(d, LightCreateSpotBatch(&d->lights, NULL, first_id, 1, count, data));
}

void Dx12Color(DX *d, float r, float g, float b, float a)
{
    int changed = 0;
    if (!d || GetContext() != d) return;
    EnterCriticalSection(&d->sc->lock);
    if (d->clear_color[0] != r || d->clear_color[1] != g ||
        d->clear_color[2] != b || d->clear_color[3] != a) {
        d->clear_color[0] = r; d->clear_color[1] = g;
        d->clear_color[2] = b; d->clear_color[3] = a;
        d->sc->render_pending = 1;
        changed = 1;
    }
    LeaveCriticalSection(&d->sc->lock);
    if (changed) WakeLoop(d);
}

void Dx12Draw(DX *d)
{
    if (!d || GetContext() != d) return;
    RequestRender(d);
    if (InterlockedCompareExchange(&d->loop_running, 0, 0) == 0 &&
        GetCurrentThreadId() == d->window_thread) {
        int alive;
        if (InterlockedCompareExchange(&d->draw_pump_active, 1, 0) != 0)
            return;
        alive = PumpSingleWindowMessages(d);
        if (GetContext() != d)
            return;
        if (alive) {
            (void)MotionStep(d);
            (void)Render(d, 1);
        }
        InterlockedExchange(&d->draw_pump_active, 0);
    }
}

static void PollGamepadsIfAvailable(DX *d)
{
    if (!d) return;
    if (!d->poll_gamepads_resolved) {
        HMODULE mod = GetModuleHandleW(L"pbe_window.dll");
        if (mod)
            d->poll_gamepads = (void (*)(void))GetProcAddress(mod, "EventPollGamepads");
        d->poll_gamepads_resolved = 1;
    }
    if (d->poll_gamepads) d->poll_gamepads();
}

int Dx12PollEvents(DX *d)
{
    int alive;
    if (!d || GetContext() != d) return 0;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if (InterlockedCompareExchange(&d->draw_pump_active, 1, 0) != 0)
        return IsWindow(d->win) ? 1 : 0;
    alive = PumpSingleWindowMessages(d);
    if (GetContext() != d)
        return 0;
    if (alive) PollGamepadsIfAvailable(d);
    InterlockedExchange(&d->draw_pump_active, 0);
    return alive;
}

/* Attesa esplicita della GPU per benchmark e sincronizzazioni richieste
   dall'applicazione. Non viene inserita nel percorso normale di rendering. */
int Dx12WaitIdle(DX *d)
{
    if (!d || GetContext() != d) {
        InterlockedExchange(&g_last_hresult, (LONG)DXGI_ERROR_INVALID_CALL);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if (InterlockedCompareExchange(&d->loop_running, 0, 0) != 0) {
        SetLastHRESULT(d, DXGI_ERROR_INVALID_CALL);
        return 0;
    }
    if (!WaitAll(d)) return 0;
    if (d->profile_enabled && d->profile_has_result &&
        !ReadGpuProfile(d, d->profile_last_frame)) return 0;
    SetLastHRESULT(d, S_OK);
    return 1;
}

/* Screenshot deterministico: renderiza un frame, copia il backbuffer in un
   buffer READBACK e lo restituisce come RGBA8 compatto (width*height*4 byte,
   riga 0 in alto). Non passa dal DWM, quindi non dipende da DPI, composizione,
   finestra coperta o filtri del compositor: e' esattamente cio' che la GPU
   ha scritto. Solo sul thread finestra, a loop fermo.
   Ritorna 1 se ok. width/height ricevono la dimensione del backbuffer. */
int Dx12Screenshot(DX *d, uint8_t *out_rgba, uint64_t capacity,
                   uint32_t *out_width, uint32_t *out_height)
{
    HRESULT hr;
    UINT pitch, w, h;
    UINT64 need;
    uint8_t *mapped = NULL;
    D3D12_RANGE rr, nw;
    if (!d || GetContext() != d) {
        InterlockedExchange(&g_last_hresult, (LONG)DXGI_ERROR_INVALID_CALL);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    if (InterlockedCompareExchange(&d->loop_running, 0, 0) != 0) {
        SetLastHRESULT(d, DXGI_ERROR_INVALID_CALL);
        return 0;
    }
    /* Allinea il backbuffer all'area client prima di misurare. */
    hr = ResizeSwapchain(d);
    if (FAILED(hr)) { SetLastHRESULT(d, hr); return 0; }
    if (d->minimized) { SetLastHRESULT(d, E_FAIL); return 0; }
    w = d->width; h = d->height;
    pitch = (w * 4u + 255u) & ~255u;     /* D3D12_TEXTURE_DATA_PITCH_ALIGNMENT */
    need = (UINT64)pitch * h;
    if (out_width) *out_width = w;
    if (out_height) *out_height = h;
    /* Sonda: buffer nullo e capacita' 0 = restituisci solo la dimensione. */
    if (!out_rgba || capacity < (UINT64)w * h * 4u) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    if (!WaitAll(d)) return 0;
    hr = EnsureShotBuffer(d, w, h);
    if (FAILED(hr)) { SetLastHRESULT(d, hr); return 0; }
    d->shot_request = 1;
    RequestRender(d);
    {
        int use_proc = 0;
        if (d->procedural_grid_enabled) {
            EnterCriticalSection(&d->sc->lock);
            use_proc = (d->sc->count == 0u);
            LeaveCriticalSection(&d->sc->lock);
        }
        d->procedural_draw_active = use_proc;
        d->world_step_done = 1;
        int rendered = Render(d, 1);
        d->procedural_draw_active = 0;
        if (!rendered || d->shot_request != 2) {
            d->shot_request = 0;
            if (rendered) SetLastHRESULT(d, E_FAIL);
            return 0;
        }
    }
    d->shot_request = 0;
    w = d->width; h = d->height;
    pitch = d->shot_pitch;
    need = (UINT64)pitch * h;
    if (out_width) *out_width = w;
    if (out_height) *out_height = h;
    if (!d->shot_buffer || d->shot_bytes < need ||
        capacity < (UINT64)w * h * 4u) {
        SetLastHRESULT(d, capacity < (UINT64)w * h * 4u ? E_INVALIDARG : E_FAIL);
        return 0;
    }
    if (!WaitAll(d)) return 0;
    rr.Begin = 0; rr.End = (SIZE_T)need;
    hr = ID3D12Resource_Map(d->shot_buffer, 0, &rr, (void **)&mapped);
    if (FAILED(hr) || !mapped) { SetLastHRESULT(d, FAILED(hr) ? hr : E_FAIL); return 0; }
    for (UINT y = 0; y < h; ++y)
        memcpy(out_rgba + (size_t)y * w * 4u, mapped + (size_t)y * pitch, (size_t)w * 4u);
    nw.Begin = 0; nw.End = 0;
    ID3D12Resource_Unmap(d->shot_buffer, 0, &nw);
    SetLastHRESULT(d, S_OK);
    return 1;
}

/* 1 se la swap chain e' creata con DXGI_SCALING_NONE (nessun ricampionamento
   del compositor), 0 se e' dovuta ripiegare su STRETCH. */
int Dx12ScalingIsNone(DX *d)
{
    if (!d || GetContext() != d) return 0;
    return d->swap_scaling_none;
}

int Dx12SetProfiling(DX *d, int enabled)
{
    if (!d || GetContext() != d ||
        InterlockedCompareExchange(&d->loop_running, 0, 0) != 0) {
        if (d) SetLastHRESULT(d, DXGI_ERROR_INVALID_CALL);
        return 0;
    }
    if (enabled) {
        LARGE_INTEGER qpc_frequency;
        HRESULT hr = EnsureGpuProfileResources(d);
        if (FAILED(hr)) {
            SetLastHRESULT(d, hr);
            return 0;
        }
        if (!QueryPerformanceFrequency(&qpc_frequency) || qpc_frequency.QuadPart <= 0) {
            SetLastHRESULT(d, E_FAIL);
            return 0;
        }
        d->profile_qpc_frequency = (UINT64)qpc_frequency.QuadPart;
        d->profile_gpu_ns = 0u;
        d->profile_wait_ns = 0u;
        d->profile_pack_ns = 0u;
        d->profile_scene_ns = 0u;
        d->profile_present_ns = 0u;
        d->profile_capacity_ns = 0u;
        d->profile_acquire_wait_ns = 0u;
        d->profile_xy_ns = 0u;
        d->profile_color_ns = 0u;
        d->profile_borrow_ns = 0u;
        d->profile_prepare_ns = 0u;
        d->profile_text_ns = 0u;
        d->profile_record_ns = 0u;
        d->profile_submit_ns = 0u;
        d->profile_signal_ns = 0u;
        d->profile_has_result = 0;
        d->profile_enabled = 1;
    } else {
        d->profile_enabled = 0;
        d->profile_gpu_ns = 0u;
        d->profile_wait_ns = 0u;
        d->profile_pack_ns = 0u;
        d->profile_scene_ns = 0u;
        d->profile_present_ns = 0u;
        d->profile_capacity_ns = 0u;
        d->profile_acquire_wait_ns = 0u;
        d->profile_xy_ns = 0u;
        d->profile_color_ns = 0u;
        d->profile_borrow_ns = 0u;
        d->profile_prepare_ns = 0u;
        d->profile_text_ns = 0u;
        d->profile_record_ns = 0u;
        d->profile_submit_ns = 0u;
        d->profile_signal_ns = 0u;
        d->profile_has_result = 0;
    }
    SetLastHRESULT(d, S_OK);
    return 1;
}

/* Profiler: UNA funzione per tutte le fasi (invece di un export per fase).
   stage = PBE_PROFILE_* (stessi valori in PBE_DX12.py). 0 se stage ignoto. */
enum {
    PBE_PROFILE_GPU = 0, PBE_PROFILE_WAIT, PBE_PROFILE_PACK, PBE_PROFILE_SCENE,
    PBE_PROFILE_PRESENT, PBE_PROFILE_CAPACITY, PBE_PROFILE_ACQUIRE_WAIT,
    PBE_PROFILE_XY, PBE_PROFILE_COLOR, PBE_PROFILE_BORROW, PBE_PROFILE_PREPARE,
    PBE_PROFILE_TEXT, PBE_PROFILE_RECORD, PBE_PROFILE_SUBMIT, PBE_PROFILE_SIGNAL
};

UINT64 Dx12ProfileNs(const DX *d, UINT32 stage)
{
    if (!d || GetContext() != d) return 0u;
    switch (stage) {
    case PBE_PROFILE_GPU:          return d->profile_gpu_ns;
    case PBE_PROFILE_WAIT:         return d->profile_wait_ns;
    case PBE_PROFILE_PACK:         return d->profile_pack_ns;
    case PBE_PROFILE_SCENE:        return d->profile_scene_ns;
    case PBE_PROFILE_PRESENT:      return d->profile_present_ns;
    case PBE_PROFILE_CAPACITY:     return d->profile_capacity_ns;
    case PBE_PROFILE_ACQUIRE_WAIT: return d->profile_acquire_wait_ns;
    case PBE_PROFILE_XY:           return d->profile_xy_ns;
    case PBE_PROFILE_COLOR:        return d->profile_color_ns;
    case PBE_PROFILE_BORROW:       return d->profile_borrow_ns;
    case PBE_PROFILE_PREPARE:      return d->profile_prepare_ns;
    case PBE_PROFILE_TEXT:         return d->profile_text_ns;
    case PBE_PROFILE_RECORD:       return d->profile_record_ns;
    case PBE_PROFILE_SUBMIT:       return d->profile_submit_ns;
    case PBE_PROFILE_SIGNAL:       return d->profile_signal_ns;
    default:                       return 0u;
    }
}

/* Scarica i messaggi gia' accodati prima di consumare un frame GPU.
   In questo modo input, cursore e richieste Win32 hanno priorita' rispetto
   al rendering quando entrambi diventano pronti nello stesso intervallo. */
static int PumpWindowMessages(DX *d)
{
    MSG msg;
    while (PeekMessageW(&msg, NULL, 0, 0, PM_REMOVE)) {
        if (msg.message == WM_QUIT) {
            if (d) InterlockedExchange(&d->quit_requested, 1);
            return 0;
        }
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
        if (d && InterlockedCompareExchange(&d->quit_requested, 0, 0) != 0)
            return 0;
    }
    return !d || InterlockedCompareExchange(&d->quit_requested, 0, 0) == 0;
}

/* Scarica i messaggi Win32 pendenti per la finestra DX12 senza consumare
   messaggi di thread estranei (come WM_QUIT residui di una finestra precedente).
   Evita di dover chiamare PeekMessageW/TranslateMessage/DispatchMessageW in Python. */
static int PumpSingleWindowMessages(DX *d)
{
    MSG msg;
    if (!d || GetContext() != d || !d->win || !IsWindow(d->win))
        return 0;
    while (PeekMessageW(&msg, d->win, 0, 0, PM_REMOVE)) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
        if (GetContext() != d || !IsWindow(d->win))
            return 0;
    }
    return GetContext() == d && IsWindow(d->win);
}

void Dx12Free(DX *d);
void Dx12Loop(DX *d)
{
    MSG msg;
    if (!d || GetContext() != d) return;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return;
    }
    if (InterlockedCompareExchange(&d->loop_running, 1, 0) != 0) {
        SetLastHRESULT(d, DXGI_ERROR_INVALID_CALL);
        return;
    }

    InterlockedExchange(&d->wake_pending, 0);
    MotionResetClock(d);
    (void)MotionTimerSync(d);

    /* DXGI richiede di attendere il frame-latency object prima di ogni
       rendering, incluso il primo frame. Anche durante questa attesa il
       thread continua a servire i messaggi Win32: niente finestra apparentemente
       bloccata se la prima presentazione tarda o arrivano eventi in coda. */
    if (d->frame_wait && !d->frame_wait_acquired) {
        for (;;) {
            DWORD wait_result = MsgWaitForMultipleObjectsEx(
                1, &d->frame_wait, INFINITE, QS_ALLINPUT, MWMO_INPUTAVAILABLE);
            if (wait_result == WAIT_OBJECT_0) {
                d->frame_wait_acquired = 1;
                break;
            }
            if (wait_result == WAIT_OBJECT_0 + 1u) {
                if (!PumpWindowMessages(d)) goto loop_exit;
                continue;
            }
            SetLastHRESULT(d, HRESULT_FROM_WIN32(GetLastError()));
            goto loop_exit;
        }
    }
    if (!PumpWindowMessages(d)) goto loop_exit;
    if (!Render(d, 1) && IsDeviceLostHRESULT(GetLastHRESULT(d)))
        goto loop_exit;
    if (InterlockedCompareExchange(&d->quit_requested, 0, 0) != 0)
        goto loop_exit;

    /* Unico message pump Win32 del thread della finestra. La WndProc DX12
       inoltra ogni messaggio alla WndProc originale di pbe_window.c.
       - Scena ferma: GetMessage bloccante, zero CPU.
       - Oggetti in movimento: il loop e' scandito dal refresh del monitor
         (waitable object DXGI). A ogni refresh: dt da QPC, x += v*dt, frame. */
    for (;;) {
        int animating = 0;
        if (InterlockedCompareExchange(&d->quit_requested, 0, 0) != 0)
            break;
        if (d->frame_wait) {
            EnterCriticalSection(&d->sc->lock);
            animating = (d->sc->moving_count != 0u || TextHasMotion(d) ||
                         SpriteHasMotion(d) || LineHasMotion(d) ||
                         PbeWorldHasMotion() || PbeMediaHasMotion() ||
                         PbeParticleHasMotion() || CameraHasMotion(d)) && !d->modal;
            LeaveCriticalSection(&d->sc->lock);
        }

        if (!animating || d->minimized) {
            d->fps_clock_valid = 0;
            if (d->minimized) {
                /* Da minimizzata non esiste un frame da presentare: dorme fino
                   al prossimo messaggio (in particolare WM_SIZE al restore). */
                DWORD wait_result = MsgWaitForMultipleObjectsEx(
                    0, NULL, INFINITE, QS_ALLINPUT, MWMO_INPUTAVAILABLE);
                if (wait_result == WAIT_FAILED) {
                    SetLastHRESULT(d, HRESULT_FROM_WIN32(GetLastError()));
                    break;
                }
                if (!PumpWindowMessages(d)) break;
                continue;
            }
            BOOL result = GetMessageW(&msg, NULL, 0, 0);
            if (result == -1) {
                SetLastHRESULT(d, HRESULT_FROM_WIN32(GetLastError()));
                break;
            }
            if (result == 0) break; /* WM_QUIT */
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
            continue;
        }

        DWORD w = d->frame_wait_acquired
            ? WAIT_OBJECT_0
            : MsgWaitForMultipleObjectsEx(1, &d->frame_wait, 100, QS_ALLINPUT,
                                          MWMO_INPUTAVAILABLE);
        if (w == WAIT_OBJECT_0) {
            d->frame_wait_acquired = 1;
            /* Se frame e input sono pronti insieme, prima svuotiamo la coda:
               mouse, tastiera, cursor e resize non aspettano la fine del Draw. */
            if (!PumpWindowMessages(d)) break;
            PollGamepadsIfAvailable(d);
            if (d->minimized) continue;
            /* Se il target e' divisore del refresh, DXGI scandisce gia' il
               loop tramite Present(N) e il frame-latency waitable object.
               Solo i rapporti non rappresentabili richiedono il limiter QPC. */
            if (d->fps_software && !WaitForFrameRate(d)) break;
            if (d->minimized) continue;
            /* Render sempre: ogni segnale del waitable va restituito con un
               Present, altrimenti il frame-latency object smette di avanzare. */
            (void)MotionStep(d);
            if (!Render(d, 1) && IsDeviceLostHRESULT(GetLastHRESULT(d)))
                break;
            if (InterlockedCompareExchange(&d->quit_requested, 0, 0) != 0)
                break;
        } else if (w == WAIT_OBJECT_0 + 1u || w == WAIT_TIMEOUT) {
            if (!PumpWindowMessages(d)) break;
        } else if (w == WAIT_FAILED) {
            SetLastHRESULT(d, HRESULT_FROM_WIN32(GetLastError()));
            break;
        } else {
            SetLastHRESULT(d, E_FAIL);
            break;
        }
    }

loop_exit:
    InterlockedExchange(&d->loop_running, 0);
    d->fps_clock_valid = 0;
    (void)MotionTimerSync(d); /* ferma il timer finche' il loop non viene riavviato */
    InterlockedExchange(&d->wake_pending, 0);
    /* Finestra chiusa (X, Alt+F4, WindowClose): il contesto non puo' piu'
       presentare. Liberiamo subito scene, GIF, World e risorse GPU invece di
       lasciarle vive fino a un Dx12Free che il programma potrebbe non chiamare.
       Una successiva Dx12Free(d) e' sicura: il contesto non e' piu' quello
       corrente e la chiamata ritorna senza toccare il puntatore. */
    if (!IsWindow(d->win))
        Dx12Free(d);
}

int Dx12Alive(void)
{
    return GetContext() != NULL;
}

void Dx12Free(DX *d)
{
    DX *current;
    if (!d) return;
    if (InterlockedCompareExchange(&g_init_lock, 1, 0) != 0) {
        InterlockedExchange(&g_last_hresult, (LONG)DXGI_ERROR_INVALID_CALL);
        return;
    }
    current = GetContext();
    if (current != d) {
        InterlockedExchange(&g_init_lock, 0);
        return;
    }
    if (InterlockedCompareExchange(&d->loop_running, 0, 0) != 0) {
        SetLastHRESULT(d, DXGI_ERROR_INVALID_CALL);
        InterlockedExchange(&g_init_lock, 0);
        return;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        InterlockedExchange(&g_init_lock, 0);
        return;
    }

    /* Rimuove in modo sicuro la subclass comctl32 (funziona anche con overlay). */
    if (d->wndproc_subclassed && IsWindow(d->win)) {
        (void)RemoveWindowSubclass(d->win, Dx12SubclassProc, 0x50424531u);
        d->wndproc_subclassed = 0;
    }

    /* Blocca una nuova inizializzazione finché tutte le risorse sono rilasciate. */
    InterlockedExchangePointer((PVOID volatile *)&g_dx, NULL);
    CameraUpdateSharedSnapshot(NULL);
    PbeRectSetWindow(NULL);
    PbeTextSetWindow(NULL);
    PbeSpriteSetWindow(NULL);
    PbeLineSetWindow(NULL);
    PbeMediaDetach();
    PbeWorldDetach();
    PbeParticleClose();
    PbeSceneClose();           /* blocca prima di tutto le chiamate Rect* */
    PbeTextClose();            /* e quelle Text* */
    PbeSpriteClose();          /* e quelle Sprite* */
    PbeLineClose();            /* e quelle Line* */
    (void)WaitAll(d);
    ReleaseDxResources(d);
    free(d);
    InterlockedExchange(&g_last_hresult, (LONG)S_OK);
    InterlockedExchange(&g_init_lock, 0);
}

HRESULT Dx12LastError(void)
{
    return (HRESULT)InterlockedCompareExchange(&g_last_hresult, 0, 0);
}

static int CameraApiCheck(DX *d)
{
    if (!d || GetContext() != d) {
        InterlockedExchange(&g_last_hresult, (LONG)DXGI_ERROR_INVALID_CALL);
        return 0;
    }
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return 0;
    }
    SetLastHRESULT(d, S_OK);
    return 1;
}

int Dx12CameraSet(DX *d, float x, float y, float zoom, float rotation)
{
    if (!CameraApiCheck(d)) return 0;
    if (!isfinite(x) || !isfinite(y) || !isfinite(zoom) || !(zoom > 0.0f) ||
        !isfinite(1.0f / zoom) || !isfinite(rotation)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    d->cam_x = x;
    d->cam_y = y;
    d->cam_zoom = zoom;
    d->cam_rotation = rotation;
    CameraRecompute(d, 0.0f, 0.0f);
    EnterCriticalSection(&d->sc->lock);
    d->sc->render_pending = 1;
    LeaveCriticalSection(&d->sc->lock);
    RequestRender(d);
    return 1;
}

int Dx12CameraMove(DX *d, float dx, float dy)
{
    if (!CameraApiCheck(d)) return 0;
    if (!isfinite(dx) || !isfinite(dy)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    d->cam_x += dx;
    d->cam_y += dy;
    CameraRecompute(d, 0.0f, 0.0f);
    EnterCriticalSection(&d->sc->lock);
    d->sc->render_pending = 1;
    LeaveCriticalSection(&d->sc->lock);
    RequestRender(d);
    return 1;
}

int Dx12CameraLookAt(DX *d, float world_x, float world_y)
{
    float vw, vh;
    if (!CameraApiCheck(d)) return 0;
    if (!isfinite(world_x) || !isfinite(world_y)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    vw = d->viewport_size[0] > 0.0f ? d->viewport_size[0] : (float)d->width;
    vh = d->viewport_size[1] > 0.0f ? d->viewport_size[1] : (float)d->height;
    d->cam_x = world_x - vw * 0.5f;
    d->cam_y = world_y - vh * 0.5f;
    CameraRecompute(d, 0.0f, 0.0f);
    EnterCriticalSection(&d->sc->lock);
    d->sc->render_pending = 1;
    LeaveCriticalSection(&d->sc->lock);
    RequestRender(d);
    return 1;
}

int Dx12CameraZoom(DX *d, float zoom)
{
    if (!CameraApiCheck(d)) return 0;
    if (!isfinite(zoom) || !(zoom > 0.0f) || !isfinite(1.0f / zoom)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    d->cam_zoom = zoom;
    CameraRecompute(d, 0.0f, 0.0f);
    EnterCriticalSection(&d->sc->lock);
    d->sc->render_pending = 1;
    LeaveCriticalSection(&d->sc->lock);
    RequestRender(d);
    return 1;
}

int Dx12CameraRotation(DX *d, float degrees)
{
    if (!CameraApiCheck(d)) return 0;
    if (!isfinite(degrees)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    d->cam_rotation = degrees;
    CameraRecompute(d, 0.0f, 0.0f);
    EnterCriticalSection(&d->sc->lock);
    d->sc->render_pending = 1;
    LeaveCriticalSection(&d->sc->lock);
    RequestRender(d);
    return 1;
}

int Dx12CameraReset(DX *d)
{
    if (!CameraApiCheck(d)) return 0;
    d->cam_x = 0.0f;
    d->cam_y = 0.0f;
    d->cam_zoom = 1.0f;
    d->cam_rotation = 0.0f;
    d->cam_follow_active = 0;
    d->cam_shake_dur = 0.0f;
    d->cam_shake_amp = 0.0f;
    d->cam_shake_elapsed = 0.0f;
    CameraRecompute(d, 0.0f, 0.0f);
    MotionTimerSync(d);
    EnterCriticalSection(&d->sc->lock);
    d->sc->render_pending = 1;
    LeaveCriticalSection(&d->sc->lock);
    RequestRender(d);
    return 1;
}

int Dx12CameraGet(DX *d, float *out4)
{
    if (!CameraApiCheck(d)) return 0;
    if (!out4) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    out4[0] = d->cam_x;
    out4[1] = d->cam_y;
    out4[2] = d->cam_zoom;
    out4[3] = d->cam_rotation;
    return 1;
}

int Dx12CameraBounds(DX *d, int enabled, float min_x, float min_y, float max_x, float max_y)
{
    if (!CameraApiCheck(d)) return 0;
    if (enabled != 0 && enabled != 1) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    if (enabled) {
        if (!isfinite(min_x) || !isfinite(min_y) || !isfinite(max_x) || !isfinite(max_y) ||
            max_x < min_x || max_y < min_y) {
            SetLastHRESULT(d, E_INVALIDARG);
            return 0;
        }
        d->cam_bounds_enabled = 1;
        d->cam_min_x = min_x;
        d->cam_min_y = min_y;
        d->cam_max_x = max_x;
        d->cam_max_y = max_y;
    } else {
        d->cam_bounds_enabled = 0;
    }
    CameraRecompute(d, 0.0f, 0.0f);
    EnterCriticalSection(&d->sc->lock);
    d->sc->render_pending = 1;
    LeaveCriticalSection(&d->sc->lock);
    RequestRender(d);
    return 1;
}

int Dx12CameraFollow(DX *d, uint32_t kind, int32_t target_id, float smooth, float ox, float oy)
{
    float xywh[4] = {0};
    uint8_t state = 0u;
    if (!CameraApiCheck(d)) return 0;
    if (kind > PBE_WORLD_LINE || !isfinite(smooth) || smooth < 0.0f ||
        !isfinite(ox) || !isfinite(oy)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    if (LightSnapshot(kind, &target_id, 1u, xywh, &state) != 1 || !(state & 1u)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    d->cam_follow_active = 1;
    d->cam_follow_kind = kind;
    d->cam_follow_id = target_id;
    d->cam_follow_gen = LightTargetGen(kind, target_id);
    d->cam_follow_smooth = smooth;
    d->cam_follow_ox = ox;
    d->cam_follow_oy = oy;
    if (smooth == 0.0f) {
        float vw = d->viewport_size[0] > 0.0f ? d->viewport_size[0] : (float)d->width;
        float vh = d->viewport_size[1] > 0.0f ? d->viewport_size[1] : (float)d->height;
        d->cam_x = xywh[0] + xywh[2] * 0.5f + ox - vw * 0.5f;
        d->cam_y = xywh[1] + xywh[3] * 0.5f + oy - vh * 0.5f;
        CameraRecompute(d, 0.0f, 0.0f);
    }
    MotionTimerSync(d);
    EnterCriticalSection(&d->sc->lock);
    d->sc->render_pending = 1;
    LeaveCriticalSection(&d->sc->lock);
    RequestRender(d);
    return 1;
}

int Dx12CameraFollowStop(DX *d)
{
    if (!CameraApiCheck(d)) return 0;
    d->cam_follow_active = 0;
    MotionTimerSync(d);
    return 1;
}

int Dx12CameraShake(DX *d, float amplitude, float duration, float frequency)
{
    if (!CameraApiCheck(d)) return 0;
    if (!isfinite(amplitude) || amplitude < 0.0f ||
        !isfinite(duration) || duration <= 0.0f ||
        !isfinite(frequency) || frequency <= 0.0f) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    d->cam_shake_amp = amplitude;
    d->cam_shake_dur = duration;
    d->cam_shake_elapsed = 0.0f;
    d->cam_shake_freq = frequency;
    d->cam_shake_seed = d->cam_shake_seed * 1664525u + 1013904223u;
    MotionTimerSync(d);
    EnterCriticalSection(&d->sc->lock);
    d->sc->render_pending = 1;
    LeaveCriticalSection(&d->sc->lock);
    RequestRender(d);
    return 1;
}

int Dx12CameraShakeStop(DX *d)
{
    if (!CameraApiCheck(d)) return 0;
    d->cam_shake_dur = 0.0f;
    d->cam_shake_amp = 0.0f;
    d->cam_shake_elapsed = 0.0f;
    CameraRecompute(d, 0.0f, 0.0f);
    MotionTimerSync(d);
    EnterCriticalSection(&d->sc->lock);
    d->sc->render_pending = 1;
    LeaveCriticalSection(&d->sc->lock);
    RequestRender(d);
    return 1;
}

int Dx12ScreenToWorld(DX *d, float sx, float sy, float *out_xy)
{
    if (!CameraApiCheck(d)) return 0;
    if (!isfinite(sx) || !isfinite(sy) || !out_xy) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    out_xy[0] = sx * d->cam_inv[0] + sy * d->cam_inv[2] + d->cam_inv[4];
    out_xy[1] = sx * d->cam_inv[1] + sy * d->cam_inv[3] + d->cam_inv[5];
    return 1;
}

int Dx12WorldToScreen(DX *d, float wx, float wy, float *out_xy)
{
    if (!CameraApiCheck(d)) return 0;
    if (!isfinite(wx) || !isfinite(wy) || !out_xy) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    out_xy[0] = wx * d->cam_gpu[0] + wy * d->cam_gpu[2] + d->cam_gpu[4];
    out_xy[1] = wx * d->cam_gpu[1] + wy * d->cam_gpu[3] + d->cam_gpu[5];
    return 1;
}

int Dx12ScreenToWorldBatch(DX *d, uint32_t count, const float *in_xy, float *out_xy)
{
    if (!CameraApiCheck(d)) return 0;
    if (count > (uint32_t)INT32_MAX || (count && (!in_xy || !out_xy))) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    for (uint32_t i = 0u; i < count; ++i) {
        if (!isfinite(in_xy[2u * i]) || !isfinite(in_xy[2u * i + 1u])) {
            SetLastHRESULT(d, E_INVALIDARG);
            return 0;
        }
    }
    for (uint32_t i = 0u; i < count; ++i) {
        float sx = in_xy[2u * i], sy = in_xy[2u * i + 1u];
        out_xy[2u * i] = sx * d->cam_inv[0] + sy * d->cam_inv[2] + d->cam_inv[4];
        out_xy[2u * i + 1u] = sx * d->cam_inv[1] + sy * d->cam_inv[3] + d->cam_inv[5];
    }
    return 1;
}

int Dx12WorldToScreenBatch(DX *d, uint32_t count, const float *in_xy, float *out_xy)
{
    if (!CameraApiCheck(d)) return 0;
    if (count > (uint32_t)INT32_MAX || (count && (!in_xy || !out_xy))) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    for (uint32_t i = 0u; i < count; ++i) {
        if (!isfinite(in_xy[2u * i]) || !isfinite(in_xy[2u * i + 1u])) {
            SetLastHRESULT(d, E_INVALIDARG);
            return 0;
        }
    }
    for (uint32_t i = 0u; i < count; ++i) {
        float wx = in_xy[2u * i], wy = in_xy[2u * i + 1u];
        out_xy[2u * i] = wx * d->cam_gpu[0] + wy * d->cam_gpu[2] + d->cam_gpu[4];
        out_xy[2u * i + 1u] = wx * d->cam_gpu[1] + wy * d->cam_gpu[3] + d->cam_gpu[5];
    }
    return 1;
}

int PbeDx12ScreenToWorldForWindow(HWND win, float sx, float sy, float *wx, float *wy)
{
    int active = 0;
    if (!wx || !wy) return 0;
    AcquireSRWLockShared(&g_cam_snap_lock);
    if (g_cam_snap_win == win && g_cam_snap_active) {
        *wx = sx * g_cam_snap_inv[0] + sy * g_cam_snap_inv[2] + g_cam_snap_inv[4];
        *wy = sx * g_cam_snap_inv[1] + sy * g_cam_snap_inv[3] + g_cam_snap_inv[5];
        active = 1;
    }
    ReleaseSRWLockShared(&g_cam_snap_lock);
    return active;
}

int PbeDx12ScreenToWorldForWindowZ(HWND win, int32_t z, float sx, float sy, float *wx, float *wy)
{
    int active = 0;
    if (!wx || !wy) return 0;
    AcquireSRWLockShared(&g_cam_snap_lock);
    if (g_cam_snap_win == win && g_cam_snap_active) {
        int found = 0;
        float fx = 1.0f, fy = 1.0f;
        for (UINT32 i = 0u; i < g_cam_snap_parallax_count; ++i) {
            const PbeParallaxBand *b = &g_cam_snap_parallax[i];
            if (z >= b->z_min && z <= b->z_max) {
                fx = b->fx;
                fy = b->fy;
                found = 1;
            }
        }
        if (found) {
            const float vw = g_cam_snap_vw;
            const float vh = g_cam_snap_vh;
            const float zoom = g_cam_snap_zoom;
            const float eff_x = g_cam_snap_eff_x * fx;
            const float eff_y = g_cam_snap_eff_y * fy;
            const float cx = eff_x + vw * 0.5f;
            const float cy = eff_y + vh * 0.5f;
            const float rad = g_cam_snap_rot * (3.14159265358979323846f / 180.0f);
            const float ic = cosf(rad) / zoom;
            const float is = sinf(rad) / zoom;
            const float inv4 = cx - (ic * (vw * 0.5f) + is * (vh * 0.5f));
            const float inv5 = cy - (-is * (vw * 0.5f) + ic * (vh * 0.5f));
            *wx = sx * ic + sy * is + inv4;
            *wy = sx * (-is) + sy * ic + inv5;
        } else {
            *wx = sx * g_cam_snap_inv[0] + sy * g_cam_snap_inv[2] + g_cam_snap_inv[4];
            *wy = sx * g_cam_snap_inv[1] + sy * g_cam_snap_inv[3] + g_cam_snap_inv[5];
        }
        active = 1;
    }
    ReleaseSRWLockShared(&g_cam_snap_lock);
    return active;
}

int Dx12SetYSort(DX *d, int enabled)
{
    int on = enabled ? 1 : 0;
    if (!CameraApiCheck(d)) return 0;
    if (d->y_sort_enabled != on) {
        d->y_sort_enabled = on;
        if (d->sc) {
            EnterCriticalSection(&d->sc->lock);
            d->sc->order_full_dirty = 1;
            d->sc->render_pending = 1;
            LeaveCriticalSection(&d->sc->lock);
        }
        if (d->sp) {
            EnterCriticalSection(&d->sp->lock);
            d->sp->order_full_dirty = 1;
            d->sp->render_pending = 1;
            LeaveCriticalSection(&d->sp->lock);
        }
        RequestRender(d);
    }
    return 1;
}

int Dx12CameraParallax(DX *d, int32_t z_min, int32_t z_max, float fx, float fy)
{
    if (!CameraApiCheck(d)) return 0;
    if (z_min > z_max || !isfinite(fx) || !isfinite(fy)) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    for (UINT32 i = 0u; i < d->cam_parallax_count; ++i) {
        if (d->cam_parallax[i].z_min == z_min && d->cam_parallax[i].z_max == z_max) {
            d->cam_parallax[i].fx = fx;
            d->cam_parallax[i].fy = fy;
            CameraUpdateSharedSnapshot(d);
            EnterCriticalSection(&d->sc->lock);
            d->sc->render_pending = 1;
            LeaveCriticalSection(&d->sc->lock);
            RequestRender(d);
            return 1;
        }
    }
    if (d->cam_parallax_count == d->cam_parallax_capacity) {
        UINT32 ncap = d->cam_parallax_capacity ? d->cam_parallax_capacity * 2u : 8u;
        PbeParallaxBand *nb = (PbeParallaxBand *)realloc(
            d->cam_parallax, (size_t)ncap * sizeof(PbeParallaxBand));
        if (!nb) {
            SetLastHRESULT(d, E_OUTOFMEMORY);
            return 0;
        }
        d->cam_parallax = nb;
        d->cam_parallax_capacity = ncap;
    }
    d->cam_parallax[d->cam_parallax_count++] = (PbeParallaxBand){ z_min, z_max, fx, fy };
    CameraUpdateSharedSnapshot(d);
    EnterCriticalSection(&d->sc->lock);
    d->sc->render_pending = 1;
    LeaveCriticalSection(&d->sc->lock);
    RequestRender(d);
    return 1;
}

int Dx12CameraParallaxRemove(DX *d, int32_t z_min, int32_t z_max)
{
    if (!CameraApiCheck(d)) return 0;
    if (z_min > z_max) {
        SetLastHRESULT(d, E_INVALIDARG);
        return 0;
    }
    for (UINT32 i = 0u; i < d->cam_parallax_count; ++i) {
        if (d->cam_parallax[i].z_min == z_min && d->cam_parallax[i].z_max == z_max) {
            if (i + 1u < d->cam_parallax_count) {
                memmove(&d->cam_parallax[i], &d->cam_parallax[i + 1u],
                        (size_t)(d->cam_parallax_count - 1u - i) * sizeof(PbeParallaxBand));
            }
            --d->cam_parallax_count;
            CameraUpdateSharedSnapshot(d);
            EnterCriticalSection(&d->sc->lock);
            d->sc->render_pending = 1;
            LeaveCriticalSection(&d->sc->lock);
            RequestRender(d);
            return 1;
        }
    }
    SetLastHRESULT(d, E_INVALIDARG);
    return 0;
}

int Dx12CameraParallaxClear(DX *d)
{
    if (!CameraApiCheck(d)) return 0;
    if (d->cam_parallax_count) {
        d->cam_parallax_count = 0u;
        CameraUpdateSharedSnapshot(d);
        EnterCriticalSection(&d->sc->lock);
        d->sc->render_pending = 1;
        LeaveCriticalSection(&d->sc->lock);
        RequestRender(d);
    }
    return 1;
}

/* ========================================================================= */
/* Runtime limits, GPU/VRAM pre-allocation, trim & live hardware telemetry.  */
/* ========================================================================= */
#define PBE_DX12_LIMIT_SPRITE_SLOTS    0u
#define PBE_DX12_LIMIT_UPLOAD_BYTES    1u
#define PBE_DX12_LIMIT_LIGHTS          2u
#define PBE_DX12_LIMIT_SHADOW_BLOCKERS 3u

int Dx12SetLimit(DX *d, uint32_t kind, uint64_t value)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return PBE_ERR_INVALID_ARG;
    }
    switch (kind) {
    case PBE_DX12_LIMIT_SPRITE_SLOTS:
        if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
        d->limit_sprite_slots = value;
        return PBE_OK;
    case PBE_DX12_LIMIT_UPLOAD_BYTES:
        d->limit_upload_bytes = value;
        return PBE_OK;
    case PBE_DX12_LIMIT_LIGHTS:
        d->lights.limit_count = value;
        return PBE_OK;
    case PBE_DX12_LIMIT_SHADOW_BLOCKERS:
        if (value > (uint64_t)UINT32_MAX) return PBE_ERR_INVALID_ARG;
        d->limit_shadow_blockers = value;
        return PBE_OK;
    default:
        return PBE_ERR_INVALID_ARG;
    }
}

int Dx12GetLimit(DX *d, uint32_t kind, uint64_t *out_value)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (!out_value) return PBE_ERR_INVALID_ARG;
    switch (kind) {
    case PBE_DX12_LIMIT_SPRITE_SLOTS: *out_value = d->limit_sprite_slots; return PBE_OK;
    case PBE_DX12_LIMIT_UPLOAD_BYTES: *out_value = d->limit_upload_bytes; return PBE_OK;
    case PBE_DX12_LIMIT_LIGHTS: *out_value = d->lights.limit_count; return PBE_OK;
    case PBE_DX12_LIMIT_SHADOW_BLOCKERS: *out_value = d->limit_shadow_blockers; return PBE_OK;
    default: return PBE_ERR_INVALID_ARG;
    }
}

int Dx12Reserve(DX *d, uint32_t rects, uint32_t sprites, uint32_t sprite_textures,
                uint32_t text_records, uint32_t text_glyphs, uint32_t line_vertices)
{
    HRESULT hr = S_OK;
    int resized = 0;
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return PBE_ERR_INVALID_ARG;
    }
    if (rects) {
        d->reserve_rects = rects;
        hr = EnsureGpuCapacity(d, rects, rects, &resized);
        if (FAILED(hr)) { SetLastHRESULT(d, hr); return PBE_ERR_OUT_OF_MEMORY; }
    }
    if (sprites) {
        d->reserve_sprites = sprites;
        hr = EnsureSpriteBuffers(d, sprites, sprites, &resized);
        if (FAILED(hr)) { SetLastHRESULT(d, hr); return PBE_ERR_OUT_OF_MEMORY; }
    }
    if (sprite_textures) {
        hr = EnsureSpritePipelines(d);
        if (FAILED(hr)) { SetLastHRESULT(d, hr); return PBE_ERR_OUT_OF_MEMORY; }
        hr = EnsureSpriteSrvHeap(d, sprite_textures);
        if (FAILED(hr)) { SetLastHRESULT(d, hr); return PBE_ERR_OUT_OF_MEMORY; }
    }
    if (text_records || text_glyphs) {
        if (text_records) d->reserve_text_records = text_records;
        if (text_glyphs) d->reserve_text_glyphs = text_glyphs;
        hr = EnsureTextBuffers(d, d->reserve_text_records, d->reserve_text_glyphs, &resized);
        if (FAILED(hr)) { SetLastHRESULT(d, hr); return PBE_ERR_OUT_OF_MEMORY; }
    }
    if (line_vertices) {
        ID3D12Resource *new_vb = NULL;
        d->reserve_line_vertices = line_vertices;
        if (line_vertices > d->gpu_line_vertex_capacity) {
            hr = CreateBufferResource(d, (UINT64)line_vertices * PBE_LINE_VERTEX_BYTES,
                                      D3D12_HEAP_TYPE_DEFAULT,
                                      D3D12_RESOURCE_STATE_COPY_DEST, &new_vb);
            if (FAILED(hr)) { SetLastHRESULT(d, hr); return PBE_ERR_OUT_OF_MEMORY; }
            RetireResource(d, d->line_vertex_buffer, 0);
            d->line_vertex_buffer = new_vb;
            d->gpu_line_vertex_capacity = line_vertices;
            d->line_vertex_state = D3D12_RESOURCE_STATE_COPY_DEST;
            if (d->ln) {
                EnterCriticalSection(&d->ln->lock);
                d->ln->vertex_full_dirty = 1;
                LeaveCriticalSection(&d->ln->lock);
            }
        }
        hr = EnsureLineUpload(d, &d->frames[0], line_vertices);
        if (FAILED(hr)) { SetLastHRESULT(d, hr); return PBE_ERR_OUT_OF_MEMORY; }
    }
    return PBE_OK;
}

int Dx12MemoryTrim(DX *d)
{
    int resized = 0;
    UINT32 need_rects = 0u, need_sprites = 0u, need_trec = 0u, need_tgly = 0u, need_lv = 0u;
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return PBE_ERR_INVALID_ARG;
    }
    d->reserve_rects = 0u;
    d->reserve_sprites = 0u;
    d->reserve_text_records = 0u;
    d->reserve_text_glyphs = 0u;
    d->reserve_line_vertices = 0u;
    (void)WaitAll(d);
    FlushRetiredResources(d, 1);

    if (d->sc) {
        EnterCriticalSection(&d->sc->lock);
        need_rects = d->sc->count;
        LeaveCriticalSection(&d->sc->lock);
    }
    if (d->sp) {
        EnterCriticalSection(&d->sp->lock);
        need_sprites = d->sp->count;
        LeaveCriticalSection(&d->sp->lock);
    }
    if (d->tx) {
        EnterCriticalSection(&d->tx->lock);
        need_trec = d->tx->count;
        need_tgly = d->tx->glyph_used;
        LeaveCriticalSection(&d->tx->lock);
    }
    if (d->ln) {
        EnterCriticalSection(&d->ln->lock);
        need_lv = d->ln->vertex_used;
        LeaveCriticalSection(&d->ln->lock);
    }
    if (d->gpu_instance_capacity > MIN_CAPACITY)
        (void)EnsureGpuCapacity(d, need_rects, need_rects, &resized);
    if (d->gpu_sprite_capacity > MIN_CAPACITY)
        (void)EnsureSpriteBuffers(d, need_sprites, need_sprites, &resized);
    if (d->gpu_text_capacity > MIN_CAPACITY || d->gpu_glyph_capacity > MIN_CAPACITY)
        (void)EnsureTextBuffers(d, need_trec, need_tgly, &resized);
    if (!need_lv && d->line_vertex_buffer) {
        ID3D12Resource_Release(d->line_vertex_buffer);
        d->line_vertex_buffer = NULL;
        d->gpu_line_vertex_capacity = 0u;
        d->line_vertex_state = D3D12_RESOURCE_STATE_COPY_DEST;
        for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
            if (d->frames[i].line_upload) {
                if (d->frames[i].line_mapped)
                    ID3D12Resource_Unmap(d->frames[i].line_upload, 0, NULL);
                ID3D12Resource_Release(d->frames[i].line_upload);
                d->frames[i].line_upload = NULL;
                d->frames[i].line_mapped = NULL;
                d->frames[i].line_upload_capacity = 0u;
            }
        }
    }
    (void)WaitAll(d);
    FlushRetiredResources(d, 1);
    return PBE_OK;
}

int Dx12LightsClear(DX *d)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return PBE_ERR_INVALID_ARG;
    }
    if (d->lights.count || d->lights.attached) {
        d->lights.count = 0u;
        d->lights.attached = 0u;
        if (d->lights.table && d->lights.table_cap)
            memset(d->lights.table, 0, (size_t)d->lights.table_cap * sizeof(uint32_t));
        ++d->lights.version;
    }
    RequestRender(d);
    return PBE_OK;
}

int Dx12ShadowsClear(DX *d)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return PBE_ERR_INVALID_ARG;
    }
    for (UINT32 i = 0u; i < d->shadow_count; ++i)
        ShadowBoxGeometryFree(&d->shadow_boxes[i]);
    d->shadow_count = 0u;
    RequestRender(d);
    return PBE_OK;
}

int Dx12ReflectionsClear(DX *d)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (GetCurrentThreadId() != d->window_thread) {
        SetLastHRESULT(d, HRESULT_FROM_WIN32(ERROR_INVALID_THREAD_ID));
        return PBE_ERR_INVALID_ARG;
    }
    d->reflection_count = 0u;
    RequestRender(d);
    return PBE_OK;
}

int Dx12ClipRect(DX *d, uint32_t clip_id, float x, float y, float w, float h)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (clip_id == 0u || clip_id >= PBE_CLIP_RECT_MAX) return PBE_ERR_INVALID_ARG;
    if (!isfinite(x) || !isfinite(y) || !isfinite(w) || !isfinite(h) || w < 0.0f || h < 0.0f)
        return PBE_ERR_INVALID_ARG;
    D3D12_RECT r;
    r.left = (LONG)floorf(x);
    r.top = (LONG)floorf(y);
    r.right = (LONG)ceilf(x + w);
    r.bottom = (LONG)ceilf(y + h);
    d->clip_rects[clip_id] = r;
    d->clip_valid[clip_id] = 1u;
    RequestRender(d);
    return PBE_OK;
}

int Dx12ClipRectClear(DX *d, uint32_t clip_id)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (clip_id == 0u || clip_id >= PBE_CLIP_RECT_MAX) return PBE_ERR_INVALID_ARG;
    d->clip_valid[clip_id] = 0u;
    memset(&d->clip_rects[clip_id], 0, sizeof(D3D12_RECT));
    RequestRender(d);
    return PBE_OK;
}

int Dx12ClipRectsClear(DX *d)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    memset(d->clip_valid, 0, sizeof(d->clip_valid));
    memset(d->clip_rects, 0, sizeof(d->clip_rects));
    RequestRender(d);
    return PBE_OK;
}

int Dx12ReserveVideoMemory(DX *d, uint64_t bytes)
{
    HRESULT hr;
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (!d->adapter3) return PBE_ERR_NOT_INITIALIZED;
    hr = IDXGIAdapter3_SetVideoMemoryReservation(d->adapter3, 0u,
                                                 DXGI_MEMORY_SEGMENT_GROUP_LOCAL,
                                                 bytes);
    if (FAILED(hr)) {
        SetLastHRESULT(d, hr);
        return PBE_ERR_OUT_OF_MEMORY;
    }
    return PBE_OK;
}

int Dx12MemoryInfo(DX *d, uint64_t *out16)
{
    DXGI_QUERY_VIDEO_MEMORY_INFO local_info, nonlocal_info;
    uint64_t ram_total = 0u, ram_avail = 0u, page_size = 0u;
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (!out16) return PBE_ERR_INVALID_ARG;
    memset(out16, 0, 16u * sizeof(uint64_t));
    memset(&local_info, 0, sizeof(local_info));
    memset(&nonlocal_info, 0, sizeof(nonlocal_info));
    if (d->adapter3) {
        (void)IDXGIAdapter3_QueryVideoMemoryInfo(d->adapter3, 0u,
                                                 DXGI_MEMORY_SEGMENT_GROUP_LOCAL,
                                                 &local_info);
        (void)IDXGIAdapter3_QueryVideoMemoryInfo(d->adapter3, 0u,
                                                 DXGI_MEMORY_SEGMENT_GROUP_NON_LOCAL,
                                                 &nonlocal_info);
    }
    (void)PbeHostMemoryQuery(&ram_total, &ram_avail, &page_size);
    out16[0] = (uint64_t)local_info.Budget;
    out16[1] = (uint64_t)local_info.CurrentUsage;
    out16[2] = (uint64_t)local_info.AvailableForReservation;
    out16[3] = (uint64_t)local_info.CurrentReservation;
    out16[4] = (uint64_t)nonlocal_info.Budget;
    out16[5] = (uint64_t)nonlocal_info.CurrentUsage;
    out16[6] = ram_total;
    out16[7] = ram_avail;
    out16[8] = (uint64_t)d->resource_binding_tier;
    out16[9] = 16384u;
    out16[10] = (uint64_t)d->gpu_instance_capacity;
    out16[11] = (uint64_t)d->gpu_sprite_capacity;
    out16[12] = (uint64_t)d->sprite_srv_capacity;
    out16[13] = (uint64_t)d->gpu_text_capacity;
    out16[14] = (uint64_t)d->gpu_glyph_capacity;
    out16[15] = (uint64_t)d->gpu_line_vertex_capacity;
    return PBE_OK;
}

/* ========================================================================= */
/* Second-Pass Exports: Device Recovery, Color Space, TimeScale              */
/* ========================================================================= */
int Dx12IsDeviceLost(DX *d)
{
    if (!d || GetContext() != d) return 0;
    return InterlockedCompareExchange(&d->device_lost, 0, 0) != 0 ? 1 : 0;
}

int Dx12SetColorSpace(DX *d, uint32_t mode)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (mode > PBE_COLORSPACE_LINEAR) return PBE_ERR_INVALID_ARG;
    if (d->color_space != mode) {
        d->color_space = mode;
        if (mode == PBE_COLORSPACE_LINEAR && !d->light_pipeline)
            (void)CreateLightPipelines(d);
        RequestRender(d);
    }
    return PBE_OK;
}

uint32_t Dx12GetColorSpace(DX *d)
{
    if (!d || GetContext() != d) return PBE_COLORSPACE_SRGB;
    return d->color_space;
}

int Dx12SetTimeScale(DX *d, float scale)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (!isfinite(scale) || scale < 0.0f) return PBE_ERR_INVALID_ARG;
    d->time_scale = scale;
    return PBE_OK;
}

float Dx12GetTimeScale(DX *d)
{
    if (!d || GetContext() != d) return 1.0f;
    return d->time_scale;
}

int Dx12Recover(DX *d)
{
    if (!d || GetContext() != d) return PBE_ERR_NOT_INITIALIZED;
    if (!IsWindow(d->win)) return PBE_ERR_INVALID_ARG;
    if (GetCurrentThreadId() != d->window_thread) return PBE_ERR_INVALID_ARG;

    /* Preserve CPU state (lighting/bloom/shadows/reflections/scenes) across GPU reset */
    int saved_lighting = d->lighting_enabled;
    int saved_shadows = d->shadows_enabled;
    int saved_refl = d->reflection_enabled;
    int saved_bloom = d->bloom_enabled;
    uint32_t saved_cs = d->color_space;
    float saved_ts = d->time_scale;
    UINT saved_rect_fmt = d->rect_format;
    UINT saved_rect_bytes = d->rect_bytes;

    if (d->motion_timer_active && IsWindow(d->win))
        KillTimer(d->win, d->motion_timer_id);
    d->motion_timer_active = 0;

    /* Release GPU COM resources cleanly without freeing scene/CPU shadow/light/reflection tables */
    ReleaseSpriteGpu(d);
    ReleaseLineGpu(d);
    ReleaseTextGpu(d);
    ReleaseParticleGpu(d);
    ReleaseRectExtrudeBuffer(d);
    ReleaseFrameUploads(d);
    FlushRetiredResources(d, 1);
    if (d->shot_buffer) { ID3D12Resource_Release(d->shot_buffer); d->shot_buffer = NULL; d->shot_bytes = 0u; }
    if (d->profile_readback) { ID3D12Resource_Release(d->profile_readback); d->profile_readback = NULL; }
    if (d->profile_query) { ID3D12QueryHeap_Release(d->profile_query); d->profile_query = NULL; }
    PsoCacheSave(d);
    ReleaseDynamicGpuBuffers(d);
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        if (d->frames[i].list) { ID3D12GraphicsCommandList_Release(d->frames[i].list); d->frames[i].list = NULL; }
        if (d->frames[i].allocator) { ID3D12CommandAllocator_Release(d->frames[i].allocator); d->frames[i].allocator = NULL; }
        FrameResources *f = &d->frames[i];
        if (f->light_upload) { if (f->light_mapped) ID3D12Resource_Unmap(f->light_upload, 0, NULL); ID3D12Resource_Release(f->light_upload); f->light_upload = NULL; f->light_mapped = NULL; f->light_capacity = f->light_count = 0u; f->light_version = 0u; }
        if (f->shadow_upload) { if (f->shadow_mapped) ID3D12Resource_Unmap(f->shadow_upload, 0, NULL); ID3D12Resource_Release(f->shadow_upload); f->shadow_upload = NULL; f->shadow_mapped = NULL; f->shadow_capacity = 0u; }
        if (f->shadow_contour_upload) { if (f->shadow_contour_mapped) ID3D12Resource_Unmap(f->shadow_contour_upload, 0, NULL); ID3D12Resource_Release(f->shadow_contour_upload); f->shadow_contour_upload = NULL; f->shadow_contour_mapped = NULL; f->shadow_contour_capacity = 0u; }
        if (f->shadow_vertex_upload) { if (f->shadow_vertex_mapped) ID3D12Resource_Unmap(f->shadow_vertex_upload, 0, NULL); ID3D12Resource_Release(f->shadow_vertex_upload); f->shadow_vertex_upload = NULL; f->shadow_vertex_mapped = NULL; f->shadow_vertex_capacity = 0u; }
        if (f->reflection_upload) { if (f->reflection_mapped) ID3D12Resource_Unmap(f->reflection_upload, 0, NULL); ID3D12Resource_Release(f->reflection_upload); f->reflection_upload = NULL; f->reflection_mapped = NULL; f->reflection_capacity = 0u; }
    }
    ReleaseRectPipelines(d);
    if (d->vignette_pipeline) { ID3D12PipelineState_Release(d->vignette_pipeline); d->vignette_pipeline = NULL; }
    if (d->vignette_root) { ID3D12RootSignature_Release(d->vignette_root); d->vignette_root = NULL; }
    ReleaseBloomTargets(d);
    ReleaseLightTargets(d);
    if (d->bloom_up_pso) { ID3D12PipelineState_Release(d->bloom_up_pso); d->bloom_up_pso = NULL; }
    if (d->bloom_down_pso) { ID3D12PipelineState_Release(d->bloom_down_pso); d->bloom_down_pso = NULL; }
    if (d->bloom_prefilter_pso) { ID3D12PipelineState_Release(d->bloom_prefilter_pso); d->bloom_prefilter_pso = NULL; }
    if (d->bloom_step_root) { ID3D12RootSignature_Release(d->bloom_step_root); d->bloom_step_root = NULL; }
    if (d->bloom_prefilter_root) { ID3D12RootSignature_Release(d->bloom_prefilter_root); d->bloom_prefilter_root = NULL; }
    if (d->bloom_rtv_heap) { ID3D12DescriptorHeap_Release(d->bloom_rtv_heap); d->bloom_rtv_heap = NULL; }
    if (d->bloom_srv_heap) { ID3D12DescriptorHeap_Release(d->bloom_srv_heap); d->bloom_srv_heap = NULL; }
    if (d->light_pipeline) { ID3D12PipelineState_Release(d->light_pipeline); d->light_pipeline = NULL; }
    if (d->light_root) { ID3D12RootSignature_Release(d->light_root); d->light_root = NULL; }
    if (d->light_comp_pipeline) { ID3D12PipelineState_Release(d->light_comp_pipeline); d->light_comp_pipeline = NULL; }
    if (d->light_comp_root) { ID3D12RootSignature_Release(d->light_comp_root); d->light_comp_root = NULL; }
    if (d->light_rtv_heap) { ID3D12DescriptorHeap_Release(d->light_rtv_heap); d->light_rtv_heap = NULL; }
    if (d->light_srv_heap) { ID3D12DescriptorHeap_Release(d->light_srv_heap); d->light_srv_heap = NULL; }
    if (d->procedural_palette_buf) { if (d->procedural_palette_mapped) ID3D12Resource_Unmap(d->procedural_palette_buf, 0, NULL); ID3D12Resource_Release(d->procedural_palette_buf); d->procedural_palette_buf = NULL; d->procedural_palette_mapped = NULL; d->procedural_palette_gpu_cap = 0u; }
    ReleaseBackbuffers(d);
    if (d->rtv_heap) { ID3D12DescriptorHeap_Release(d->rtv_heap); d->rtv_heap = NULL; }
    if (d->frame_wait) { CloseHandle(d->frame_wait); d->frame_wait = NULL; }
    if (d->swapchain) { IDXGISwapChain3_Release(d->swapchain); d->swapchain = NULL; }
    if (d->fence) { ID3D12Fence_Release(d->fence); d->fence = NULL; }
    if (d->queue) { ID3D12CommandQueue_Release(d->queue); d->queue = NULL; }
    if (d->adapter3) { IDXGIAdapter3_Release(d->adapter3); d->adapter3 = NULL; }
    if (d->device) { ID3D12Device_Release(d->device); d->device = NULL; }
    if (d->fence_event) { CloseHandle(d->fence_event); d->fence_event = NULL; }

    /* Reset fence counters & GPU sync state */
    d->next_fence = 0u;
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) d->frames[i].fence_value = 0u;
    for (UINT32 i = 0; i < BACKBUFFER_COUNT; ++i) d->backbuffer_fence[i] = 0u;
    d->frame_index = 0u;

    /* Recreate DXGI + Device + Swapchain + RTVs + Pipelines + Command Lists + Fence */
    RECT rc;
    if (!GetClientRect(d->win, &rc)) return PBE_ERR_NOT_INITIALIZED;
    d->minimized = (rc.right <= 0 || rc.bottom <= 0);
    d->width = rc.right > 0 ? (UINT)rc.right : 1u;
    d->height = rc.bottom > 0 ? (UINT)rc.bottom : 1u;
    SetDimensions(d);

    IDXGIFactory4 *factory = NULL;
    IDXGISwapChain1 *swap1 = NULL;
    IDXGISwapChain2 *swap2 = NULL;
    HRESULT hr = CreateDXGIFactory1(&IID_IDXGIFactory4, (void **)&factory);
    if (FAILED(hr)) { SetLastHRESULT(d, hr); return PBE_ERR_NOT_INITIALIZED; }
    {
        IDXGIAdapter1 *adapter = PickHighPerformanceAdapter(factory);
        hr = D3D12CreateDevice((IUnknown *)adapter, D3D_FEATURE_LEVEL_11_0, &IID_ID3D12Device, (void **)&d->device);
        if (SUCCEEDED(hr) && adapter)
            (void)IDXGIAdapter1_QueryInterface(adapter, &PBE_IID_IDXGIAdapter3, (void **)&d->adapter3);
        if (adapter) IDXGIAdapter1_Release(adapter);
        if (FAILED(hr))
            hr = D3D12CreateDevice(NULL, D3D_FEATURE_LEVEL_11_0, &IID_ID3D12Device, (void **)&d->device);
        if (SUCCEEDED(hr) && !d->adapter3) {
            LUID luid = ID3D12Device_GetAdapterLuid(d->device);
            (void)IDXGIFactory4_EnumAdapterByLuid(factory, luid, &PBE_IID_IDXGIAdapter3, (void **)&d->adapter3);
        }
    }
    if (FAILED(hr) || !d->device) { IDXGIFactory4_Release(factory); SetLastHRESULT(d, hr); return PBE_ERR_NOT_INITIALIZED; }
    PsoCacheOpen(d);
    D3D12_COMMAND_QUEUE_DESC qd; memset(&qd, 0, sizeof(qd));
    qd.Type = D3D12_COMMAND_LIST_TYPE_DIRECT;
    hr = ID3D12Device_CreateCommandQueue(d->device, &qd, &IID_ID3D12CommandQueue, (void **)&d->queue);
    if (FAILED(hr)) { IDXGIFactory4_Release(factory); SetLastHRESULT(d, hr); return PBE_ERR_NOT_INITIALIZED; }
    DXGI_SWAP_CHAIN_DESC1 sd; memset(&sd, 0, sizeof(sd));
    sd.Width = d->width; sd.Height = d->height;
    sd.Format = DXGI_FORMAT_R8G8B8A8_UNORM; sd.SampleDesc.Count = 1;
    sd.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
    sd.BufferCount = BACKBUFFER_COUNT; sd.SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD;
    sd.Flags = d->swap_flags; sd.Scaling = d->swap_scaling_none ? DXGI_SCALING_NONE : DXGI_SCALING_STRETCH;
    hr = IDXGIFactory4_CreateSwapChainForHwnd(factory, (IUnknown *)d->queue, d->win, &sd, NULL, NULL, &swap1);
    if (FAILED(hr)) { sd.Scaling = DXGI_SCALING_STRETCH; hr = IDXGIFactory4_CreateSwapChainForHwnd(factory, (IUnknown *)d->queue, d->win, &sd, NULL, NULL, &swap1); }
    if (FAILED(hr)) { IDXGIFactory4_Release(factory); SetLastHRESULT(d, hr); return PBE_ERR_NOT_INITIALIZED; }
    hr = IDXGISwapChain1_QueryInterface(swap1, &IID_IDXGISwapChain3, (void **)&d->swapchain);
    if (SUCCEEDED(IDXGISwapChain1_QueryInterface(swap1, &IID_IDXGISwapChain2, (void **)&swap2))) {
        (void)IDXGISwapChain2_SetMaximumFrameLatency(swap2, d->max_frame_latency ? d->max_frame_latency : 2u);
        d->frame_wait = IDXGISwapChain2_GetFrameLatencyWaitableObject(swap2);
        IDXGISwapChain2_Release(swap2);
    }
    IDXGISwapChain1_Release(swap1);
    IDXGIFactory4_Release(factory);
    if (FAILED(hr)) { SetLastHRESULT(d, hr); return PBE_ERR_NOT_INITIALIZED; }

    D3D12_DESCRIPTOR_HEAP_DESC hd; memset(&hd, 0, sizeof(hd));
    hd.Type = D3D12_DESCRIPTOR_HEAP_TYPE_RTV; hd.NumDescriptors = BACKBUFFER_COUNT;
    hr = ID3D12Device_CreateDescriptorHeap(d->device, &hd, &IID_ID3D12DescriptorHeap, (void **)&d->rtv_heap);
    if (FAILED(hr)) { SetLastHRESULT(d, hr); return PBE_ERR_NOT_INITIALIZED; }
    d->rtv_start = ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(d->rtv_heap).ptr;
    d->rtv_stride = ID3D12Device_GetDescriptorHandleIncrementSize(d->device, D3D12_DESCRIPTOR_HEAP_TYPE_RTV);
    if (FAILED(hr = CreateBackbufferViews(d))) { SetLastHRESULT(d, hr); return PBE_ERR_NOT_INITIALIZED; }

    d->rect_format = saved_rect_fmt;
    d->rect_bytes = saved_rect_bytes;
    d->color_space = saved_cs;
    d->time_scale = saved_ts;
    d->lighting_enabled = saved_lighting;
    d->shadows_enabled = saved_shadows;
    d->reflection_enabled = saved_refl;
    d->bloom_enabled = saved_bloom;
    if (saved_lighting || saved_refl || saved_bloom || saved_cs == PBE_COLORSPACE_LINEAR || d->tonemap_mode != PBE_TONEMAP_NONE)
        (void)CreateLightPipelines(d);
    if (saved_bloom) (void)CreateBloomPipelines(d);
    if (FAILED(hr = CreateRectPipelines(d, 0)) ||
        FAILED(hr = CreateTextPipeline(d, 0)) ||
        FAILED(hr = CreateLinePipeline(d, 0))) {
        SetLastHRESULT(d, hr);
        return PBE_ERR_NOT_INITIALIZED;
    }
    for (UINT32 i = 0; i < FRAME_COUNT; ++i) {
        if (FAILED(hr = ID3D12Device_CreateCommandAllocator(d->device, D3D12_COMMAND_LIST_TYPE_DIRECT, &IID_ID3D12CommandAllocator, (void **)&d->frames[i].allocator)) ||
            FAILED(hr = ID3D12Device_CreateCommandList(d->device, 0, D3D12_COMMAND_LIST_TYPE_DIRECT, d->frames[i].allocator, d->pipeline, &IID_ID3D12GraphicsCommandList, (void **)&d->frames[i].list)) ||
            FAILED(hr = ID3D12GraphicsCommandList_Close(d->frames[i].list))) {
            SetLastHRESULT(d, hr);
            return PBE_ERR_NOT_INITIALIZED;
        }
    }
    if (FAILED(hr = ID3D12Device_CreateFence(d->device, 0, D3D12_FENCE_FLAG_NONE, &IID_ID3D12Fence, (void **)&d->fence))) {
        SetLastHRESULT(d, hr);
        return PBE_ERR_NOT_INITIALIZED;
    }
    d->fence_event = CreateEventW(NULL, FALSE, FALSE, NULL);
    if (!d->fence_event) { SetLastHRESULT(d, HRESULT_FROM_WIN32(GetLastError())); return PBE_ERR_NOT_INITIALIZED; }

    /* Re-dirty all CPU scenes & re-decode/re-upload all textures */
    PbeSpriteMarkAllTexturesDirty();
    if (d->sc) { EnterCriticalSection(&d->sc->lock); d->sc->instance_full_dirty = 1; d->sc->order_full_dirty = 1; d->sc->border_style_dirty = 1; d->sc->extrude_dirty = 1; d->sc->render_pending = 1; LeaveCriticalSection(&d->sc->lock); }
    if (d->tx) { EnterCriticalSection(&d->tx->lock); d->tx->record_full_dirty = 1; d->tx->glyph_full_dirty = 1; d->tx->atlas_full_dirty = 1; d->tx->effect_dirty = 1; d->tx->extrude_dirty = 1; LeaveCriticalSection(&d->tx->lock); }
    if (d->sp) { EnterCriticalSection(&d->sp->lock); d->sp->instance_full_dirty = 1; d->sp->order_full_dirty = 1; d->sp->tex_dirty = 1; d->sp->extrude_dirty = 1; d->sp->render_pending = 1; LeaveCriticalSection(&d->sp->lock); }
    if (d->ln) { EnterCriticalSection(&d->ln->lock); d->ln->vertex_full_dirty = 1; d->ln->extrude_dirty = 1; d->ln->render_pending = 1; LeaveCriticalSection(&d->ln->lock); }

    InterlockedExchange(&d->device_lost, 0);
    InterlockedExchange(&d->quit_requested, 0);
    (void)MotionTimerSync(d);
    RequestRender(d);
    SetLastHRESULT(d, S_OK);
    return PBE_OK;
}
// Build completo: vedi Cfiles/build_all.sh.

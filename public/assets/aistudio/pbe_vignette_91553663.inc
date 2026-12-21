/* Shared validation only; pixel work remains entirely in HLSL. */
static int VignetteValid(int enabled, float intensity, float radius,
                         float softness, float r, float g, float b)
{
    return (enabled == 0 || enabled == 1) &&
        isfinite(intensity) && intensity >= 0.0f && intensity <= 1.0f &&
        isfinite(radius) && radius >= 0.0f &&
        isfinite(softness) && softness >= FLT_MIN &&
        isfinite(r) && r >= 0.0f && r <= 1.0f &&
        isfinite(g) && g >= 0.0f && g <= 1.0f &&
        isfinite(b) && b >= 0.0f && b <= 1.0f;
}

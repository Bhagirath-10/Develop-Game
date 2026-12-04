# RATHAYUGA in Unreal Engine 5.5: pictures from CI

Run: https://github.com/Bhagirath-10/Develop-Game/actions/runs/47406339689 (2026-12-04 20:18 UTC)

These are real frames of the packaged Linux Development build of the game (`rathayuga-linux.tar` of the same run), rendered on a GitHub runner **without a GPU** by Mesa's software Vulkan driver (lavapipe, on the CPU), in a virtual X screen. The game's screenshot mode (`-RathayugaShots`, `unreal/Source/Rathayuga/RathayugaShots.h`) waited for the tiles to load, let a fixed number of frames pass, placed the camera for each view and saved the frame. Frame times are those of the CPU renderer, not of a real graphics card. Only the tiles imported in this run are in the build, so the world ends at their edges.

The normal PC look of the game is Epic settings with Lumen global illumination and reflections, Nanite and virtual shadow maps (`unreal/Config/DefaultEngine.ini`). **The settings these pictures really used are listed below, as the game itself reported them.**

## Outcome

- **lumen_medium** (virtual X screen, up to 45 min): 0 of ? pictures in 17 s; asked for: sg.ViewDistanceQuality 1, sg.AntiAliasingQuality 1, sg.ShadowQuality 1, sg.GlobalIlluminationQuality 2, sg.ReflectionQuality 2, sg.PostProcessQuality 1, sg.TextureQuality 1, sg.EffectsQuality 1, sg.FoliageQuality 1, sg.ShadingQuality 1, r.ScreenPercentage 100.
  - the game wrote no report.json, so it never reached the map with the screenshot mode running (it did not start, or stopped while starting)
  - the game exited with code 139
  - the log suggests: the Vulkan device was refused or failed to start
  - the log suggests: the game crashed
  - the log suggests: the engine stopped on an assertion or fatal error
- **basic_sm5** (virtual X screen, up to 30 min): 0 of ? pictures in 11 s; asked for: sg.ViewDistanceQuality 1, sg.AntiAliasingQuality 1, sg.ShadowQuality 1, sg.GlobalIlluminationQuality 1, sg.ReflectionQuality 1, sg.PostProcessQuality 1, sg.TextureQuality 1, sg.EffectsQuality 1, sg.FoliageQuality 1, sg.ShadingQuality 1, r.DynamicGlobalIlluminationMethod 0, r.ReflectionMethod 2, r.Shadow.Virtual.Enable 0, r.Nanite 0, r.ScreenPercentage 100.
  - the game wrote no report.json, so it never reached the map with the screenshot mode running (it did not start, or stopped while starting)
  - the game exited with code 139
  - the log suggests: the game crashed
  - the log suggests: the engine stopped on an assertion or fatal error
- **offscreen_sm5** (offscreen, up to 25 min): 0 of ? pictures in 13 s; asked for: sg.ViewDistanceQuality 1, sg.AntiAliasingQuality 1, sg.ShadowQuality 1, sg.GlobalIlluminationQuality 1, sg.ReflectionQuality 1, sg.PostProcessQuality 1, sg.TextureQuality 1, sg.EffectsQuality 1, sg.FoliageQuality 1, sg.ShadingQuality 1, r.DynamicGlobalIlluminationMethod 0, r.ReflectionMethod 2, r.Shadow.Virtual.Enable 0, r.Nanite 0, r.ScreenPercentage 100.
  - the game wrote no report.json, so it never reached the map with the screenshot mode running (it did not start, or stopped while starting)
  - the game exited with code 139
  - the log suggests: the game crashed
  - the log suggests: the engine stopped on an assertion or fatal error

**No picture was made.** The reasons above come from the game's report and log; the full logs are in the artifact `unreal-pictures` of the run, the log excerpts in the attempt folders here.

## Software Vulkan device

```
apiVersion         = 1.4.354
	deviceName         = llvmpipe (LLVM 22.1.2, 256 bits)
	deviceType         = PHYSICAL_DEVICE_TYPE_CPU
	driverInfo         = Mesa 26.2.4-1ubuntu1~26.04.1 (LLVM 22.1.2)
	driverName         = llvmpipe
```

Features the engine may ask for:

```
bufferDeviceAddress                                = true
	descriptorIndexing                                 = true
	dynamicRendering                                   = true
	geometryShader                          = true
	maxSubgroupSize                                                               = 8
	minSubgroupSize                                                               = 8
	shaderBufferInt64Atomics                           = true
	shaderFloat64                           = true
	shaderImageInt64Atomics = true
	shaderInt16                             = true
	shaderInt64                             = true
	shaderSharedInt64Atomics                           = true
	subgroupSize                      = 8
	tessellationShader                      = true
	textureCompressionBC                    = true
	timelineSemaphore                                  = true
VK_EXT_shader_image_atomic_int64: yes
VK_KHR_shader_atomic_int64: yes
VK_EXT_mesh_shader: yes
VK_KHR_ray_query: yes
VK_KHR_acceleration_structure: yes
VK_EXT_descriptor_indexing: yes
VK_KHR_xcb_surface: yes
VK_KHR_xlib_surface: yes
```

## Files

- `<attempt>/NN_<view>.png`: the pictures; `<attempt>/report.json`: the game's own report (views, camera, sun, frame times, device, every setting); `<attempt>/attempt.json`: how the workflow started it; `<attempt>/log-excerpt.txt`: the engine log lines about the device, the renderer and the screenshot mode.
- Full game logs: artifact `unreal-pictures` of the run.

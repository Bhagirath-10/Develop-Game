// Coordinates of RATHAYUGA in Unreal (docs/design/17-unreal-engine.md, "Coordinates").
//
// Four systems meet; this file is the only place that converts between them:
//
//   world        x_km east, y_km north from the south-west corner of the map, z_m up (regions.json, locations.json,
//                missions, saves). FRathayugaWorldPos.
//   tile-local   metres from a tile's south-west corner: pos[0] east, pos[1] north, z up; rot = radians,
//                counter-clockwise seen from above, rot 0 = the front faces SOUTH (pipeline/tile_build.py ROTATION_RULE).
//   glTF         the .glb files: x east, y up, z = -north, metres (the same as three.js in preview/src/world.js).
//   Unreal       centimetres, left-handed, Z up: X = east, Y = SOUTH (= -north), Z = up, measured from a fixed origin
//                O = (8 km, 8 km) (regions.json map.origin, the heartland centre):
//                    UE.X = (x_km - 8) * 100000      UE.Y = -(y_km - 8) * 100000      UE.Z = z_m * 100
//
// Unreal 5 uses double precision world positions (Large World Coordinates), so the origin never moves at run time:
// the floating origin of the Unity plan (doc 14 B3) is not needed. The origin is still the heartland centre so that the
// whole 22 x 16 km map stays within 14 km of it (float physics and animation stay precise to about a millimetre).
//
// Yaw: a placed thing turns counter-clockwise by rot (Blender); in Unreal a positive yaw turns clockwise seen from
// above, so UE yaw = -rot in degrees. A mesh whose front is glTF +Z (Blender -Y) faces Unreal +Y (south) at yaw 0.
#pragma once

#include "CoreMinimal.h"

/** A place in world coordinates (km east, km north, metres up). Missions, locations and saves use only this. */
struct RATHAYUGA_API FRathayugaWorldPos
{
	double XKm = 0.0;
	double YKm = 0.0;
	float ZM = 0.f;

	FRathayugaWorldPos() = default;
	FRathayugaWorldPos(double InXKm, double InYKm, float InZM = 0.f) : XKm(InXKm), YKm(InYKm), ZM(InZM) {}

	/** The 1 km tile under this position (floor of the km values). */
	int32 TileX() const;
	int32 TileY() const;
	/** "t_08_09" style id of the tile under this position. */
	FString TileId() const;
	/** Distance on the ground in metres (height ignored). */
	double FlatDistanceM(const FRathayugaWorldPos& Other) const;
	/** This position moved by metres east, north and up. */
	FRathayugaWorldPos OffsetM(double EastM, double NorthM, float UpM = 0.f) const;
};

namespace RathayugaCoords
{
	/** Centimetres per metre and per kilometre. */
	constexpr double CmPerM = 100.0;
	constexpr double CmPerKm = 100000.0;
	/** The fixed origin of the Unreal world in km (regions.json map.origin: the heartland centre). */
	constexpr int32 DefaultOriginXKm = 8;
	constexpr int32 DefaultOriginYKm = 8;
	/** The school of arms of Hastinapura, where a new game starts (doc 14 C1; preview/build_assets.py start). */
	constexpr double StartXKm = 8.68;
	constexpr double StartYKm = 9.28;

	/** World km -> Unreal centimetres. */
	RATHAYUGA_API FVector WorldToUE(const FRathayugaWorldPos& P, int32 OriginXKm = DefaultOriginXKm, int32 OriginYKm = DefaultOriginYKm);
	/** Unreal centimetres -> world km (the inverse of WorldToUE). */
	RATHAYUGA_API FRathayugaWorldPos UEToWorld(const FVector& V, int32 OriginXKm = DefaultOriginXKm, int32 OriginYKm = DefaultOriginYKm);

	/** Unreal position of the south-west corner of tile (TileX, TileY). */
	RATHAYUGA_API FVector TileOriginUE(int32 TileX, int32 TileY, int32 OriginXKm = DefaultOriginXKm, int32 OriginYKm = DefaultOriginYKm);
	/** Tile-local metres (east, north, up; Blender) -> Unreal centimetres relative to the tile's south-west corner. */
	RATHAYUGA_API FVector TileLocalToUE(double EastM, double NorthM, double UpM);

	/** glTF metres (x east, y up, z = -north) -> Unreal centimetres. Swapping y and z is the handedness change. */
	RATHAYUGA_API FVector GltfToUE(const FVector& GltfMetres);
	/** glTF scale (x, y, z) -> Unreal scale (the y and z factors swap places). */
	RATHAYUGA_API FVector GltfScaleToUE(const FVector& GltfScale);
	/** glTF rotation quaternion (x, y, z, w) -> Unreal quaternion. The axis swap is a mirror, so the angle changes sign. */
	RATHAYUGA_API FQuat GltfQuatToUE(double X, double Y, double Z, double W);
	/** A glTF instance (EXT_mesh_gpu_instancing: translation, rotation, scale) as an Unreal transform. */
	RATHAYUGA_API FTransform GltfInstanceToUE(const FVector& Translation, const FVector4& Rotation, const FVector& Scale);

	/** Unreal yaw in degrees for a placement "rot" (radians, counter-clockwise): -rot, in (-180, 180]. */
	RATHAYUGA_API double YawDegFromRot(double RotRad);
	/** The direction a placed thing faces in Unreal axes (its front): rot 0 = south = +Y, pi/2 = east = +X. */
	RATHAYUGA_API FVector ForwardFromRot(double RotRad);
	/** The tile-local transform of one placement of _placements.json (pos, z, rot, uniform scale). */
	RATHAYUGA_API FTransform PlacementTransform(double EastM, double NorthM, double UpM, double RotRad, double Scale = 1.0);

	/** "t_XX_YY" (two digits each, as the tile builder names them). */
	RATHAYUGA_API FString MakeTileId(int32 X, int32 Y);
	/** Reads "t_08_09" into (8, 9). False for anything else. */
	RATHAYUGA_API bool ParseTileId(const FString& Id, int32& OutX, int32& OutY);
}

// What one imported world tile holds (made by unreal/Scripts/import_assets.py from pipeline/out/world/<tile>/).
// The streamer loads /Game/Rathayuga/Imported/World/<tile>/DA_<tile> and an ARathayugaTileActor builds the tile from it.
//
// Placements stay in the pipeline's own numbers (tile-local metres and radians, glTF instance transforms); the C++ code
// converts them with RathayugaCoords, so the conversion lives in one tested place.
#pragma once

#include "CoreMinimal.h"
#include "Engine/DataAsset.h"
#include "RathayugaTileData.generated.h"

class UStaticMesh;
class USkeletalMesh;
class UAnimSequence;

/** One mesh placed many times by _placements.json (trees, street-life props): one instanced component. */
USTRUCT(BlueprintType)
struct RATHAYUGA_API FRathayugaInstancedMesh
{
	GENERATED_BODY()

	/** What this is: "tree", "prop" (for logs and quality settings). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	FString Kind;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	TObjectPtr<UStaticMesh> Mesh;

	/** Tile-local placements: X = east m, Y = north m, Z = up m, W = rot (radians, counter-clockwise, 0 = front south). */
	UPROPERTY(EditAnywhere, Category = "Rathayuga|Tile")
	TArray<FVector4> Placements;

	/** Uniform scale per placement (empty = 1 for all). */
	UPROPERTY(EditAnywhere, Category = "Rathayuga|Tile")
	TArray<float> Scales;

	/** Beyond this distance the instances are culled (metres; 0 = never). Phones use a shorter distance. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	float CullDistanceM = 0.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	bool bCastShadow = true;

	/** True for things the player bumps into (catalogue "blocks"). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	bool bCollision = false;
};

/** A shape of the static town mesh stored once and placed many times (EXT_mesh_gpu_instancing in _static.glb). */
USTRUCT(BlueprintType)
struct RATHAYUGA_API FRathayugaGltfInstances
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	TObjectPtr<UStaticMesh> Mesh;

	/** glTF axes (x east, y up, z = -north), metres. */
	UPROPERTY(EditAnywhere, Category = "Rathayuga|Tile")
	TArray<FVector> Translations;

	/** glTF quaternions (x, y, z, w). */
	UPROPERTY(EditAnywhere, Category = "Rathayuga|Tile")
	TArray<FVector4> Rotations;

	/** glTF scales. */
	UPROPERTY(EditAnywhere, Category = "Rathayuga|Tile")
	TArray<FVector> Scales;
};

/** One animal of the street life, playing one looping clip where it stands. */
USTRUCT(BlueprintType)
struct RATHAYUGA_API FRathayugaAnimalSpawn
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	TObjectPtr<USkeletalMesh> Mesh;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	TObjectPtr<UAnimSequence> Anim;

	/** Tile-local: X = east m, Y = north m, Z = up m, W = rot radians. */
	UPROPERTY(EditAnywhere, Category = "Rathayuga|Tile")
	FVector4 Placement = FVector4(0.0, 0.0, 0.0, 0.0);
};

UCLASS(BlueprintType)
class RATHAYUGA_API URathayugaTileData : public UDataAsset
{
	GENERATED_BODY()

public:
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	FString TileId;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	int32 TileX = 0;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	int32 TileY = 0;

	/** The ground (_terrain.glb): drawn and solid. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	TArray<TObjectPtr<UStaticMesh>> TerrainMeshes;

	/** Walls, gates, palace, houses, roads, water, fields (_static.glb): drawn, not solid. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	TArray<TObjectPtr<UStaticMesh>> StaticMeshes;

	/** The simplified colliders (_collision.glb): solid, never drawn. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	TArray<TObjectPtr<UStaticMesh>> CollisionMeshes;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	TArray<FRathayugaGltfInstances> SharedInstances;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	TArray<FRathayugaInstancedMesh> Trees;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	TArray<FRathayugaInstancedMesh> Props;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	TArray<FRathayugaAnimalSpawn> Animals;

	/** Correction measured by the import script when the glTF importer's axes differ from the expected ones
	 *  (X east, Y south): yaw in degrees, a mirror of Y and a uniform scale, applied to every imported mesh. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	float ImportFixYawDeg = 0.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	bool bImportFixMirrorY = false;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	float ImportFixScale = 1.f;

	/** Where the files came from (pipeline artifact, build time), for the log. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	FString Source;

	/** The mesh-space correction as a transform (scale, then yaw). */
	FTransform GetImportFix() const;
	/** Instances of every kind (shared shapes, trees, props, animals). */
	int32 CountInstances() const;
	/** /Game/Rathayuga/Imported/World/<tile>/DA_<tile>.DA_<tile> */
	static FSoftObjectPath AssetPathFor(const FString& InTileId);
};

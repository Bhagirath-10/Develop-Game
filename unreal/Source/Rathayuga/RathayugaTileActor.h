// One 1 km world tile in the level, built from its URathayugaTileData (docs/design/17-unreal-engine.md, "Streaming").
//
// The tile actor stands at the tile's south-west corner (RathayugaCoords::TileOriginUE) and makes its components from
// the data asset: ground (solid), town meshes (drawn only), colliders (solid only), instanced shapes, trees and street
// props as hierarchical instanced meshes, and animals playing one clip. The components are transient: they are made
// again from the data whenever the actor is constructed or begins play, so the asset stays the single source.
//
// ARathayugaTileStreamer spawns and destroys these actors as the player moves. Tile actors placed in a map by hand (or
// by import_assets.py) are adopted by the streamer and never destroyed.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "RathayugaTileActor.generated.h"

class URathayugaTileData;
class USceneComponent;
class UActorComponent;
class UStaticMesh;
class UHierarchicalInstancedStaticMeshComponent;
struct FRathayugaInstancedMesh;

UCLASS()
class RATHAYUGA_API ARathayugaTileActor : public AActor
{
	GENERATED_BODY()

public:
	ARathayugaTileActor();

	/** The tile to show. Setting it in the editor rebuilds the tile. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	TObjectPtr<URathayugaTileData> TileData;

	/** Phone quality (short cull distances, fewer animals). Default: RathayugaPlatform::IsPhoneTier(). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	bool bPhoneQuality = false;

	/** Most animals per tile (phone / PC). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	int32 MaxAnimalsPhone = 40;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	int32 MaxAnimalsPc = 150;

	/** Cull distances on phones are the asset's distances times this (1500 m trees -> 600 m). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Tile")
	float PhoneCullScale = 0.4f;

	/** Makes the components from TileData (removes the old ones first). */
	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Tile")
	void BuildTile();

	/** Removes every component made by BuildTile. */
	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Tile")
	void ClearTile();

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Tile")
	bool IsBuilt() const { return bBuilt; }

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Tile")
	FString GetTileId() const;

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Tile")
	int32 GetBuiltComponentCount() const { return Built.Num(); }

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Tile")
	int32 GetBuiltInstanceCount() const { return BuiltInstances; }

	/** True when this actor was spawned by the streamer (it may destroy it again). */
	UPROPERTY(Transient)
	bool bSpawnedByStreamer = false;

	virtual void OnConstruction(const FTransform& Transform) override;

protected:
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;

private:
	UPROPERTY(VisibleAnywhere, Category = "Rathayuga|Tile")
	TObjectPtr<USceneComponent> SceneRoot;

	/** The components made by BuildTile (transient: never saved). */
	UPROPERTY(Transient)
	TArray<TObjectPtr<UActorComponent>> Built;

	int32 BuiltInstances = 0;
	bool bBuilt = false;

	void AddMeshes(const TArray<TObjectPtr<UStaticMesh>>& Meshes, const TCHAR* Prefix, bool bDrawn, bool bSolid, const FTransform& Fix);
	void AddInstanced(const FRathayugaInstancedMesh& Entry, const TCHAR* Prefix, const FTransform& Fix);
	UHierarchicalInstancedStaticMeshComponent* NewInstancedComponent(UStaticMesh* InMesh, const TCHAR* Prefix);
	FName UniqueComponentName(const TCHAR* Prefix) const;
};

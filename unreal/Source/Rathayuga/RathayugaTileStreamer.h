// Keeps the 1 km tiles around the player in memory (docs/design/17-unreal-engine.md, "Streaming").
//
// Why not World Partition: the world arrives as one set of files per tile from the Blender pipeline (and is rebuilt
// tile by tile in CI), streaming must follow the exact ring, hysteresis, cap and mission-pin rules of doc 14 B6 that
// the C# reference and its tests define, and phone and PC need different rings. So the streamer runs the ported ring
// logic (FRathayugaTileStreamerLogic) and loads one small data asset per tile asynchronously; each asset becomes an
// ARathayugaTileActor at the tile's corner. World Partition stays possible later for hand-made areas.
//
// Unreal 5 positions are doubles, so there is no floating origin: the world origin stays at (8 km, 8 km).
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "RathayugaCoords.h"
#include "RathayugaTileStreamerLogic.h"
#include "RathayugaTileStreamer.generated.h"

class ARathayugaTileActor;
class URathayugaTileData;
struct FStreamableHandle;

UCLASS()
class RATHAYUGA_API ARathayugaTileStreamer : public AActor
{
	GENERATED_BODY()

public:
	ARathayugaTileStreamer();

	/** Seconds between two ring checks. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Streaming")
	float UpdateIntervalS = 0.25f;

	/** Off: only the tiles placed in the map are shown. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Streaming")
	bool bStreamingEnabled = true;

	/** Ask only for tiles listed in game/world/regions.json (true), or for every tile of the ring (false). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Streaming")
	bool bOnlyTilesOnMap = true;

	/** Fast travel, hero switch, load: drops every tile outside the ring at the new place at once. */
	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Streaming")
	void JumpStreamingTo(const FVector& LocationUE);

	/** Keeps tiles loaded for a mission until UnpinTiles. False when too many tiles would be pinned. */
	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Streaming")
	bool PinTiles(const FString& PinOwner, const TArray<FString>& TileIds);

	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Streaming")
	void UnpinTiles(const FString& PinOwner);

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Streaming")
	int32 GetLoadedTileCount() const { return Loaded.Num(); }

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Streaming")
	int32 GetPendingTileCount() const { return Pending.Num(); }

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Streaming")
	TArray<FString> GetLoadedTileIds() const;

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Streaming")
	bool IsTileLoaded(const FString& TileId) const { return Loaded.Contains(TileId); }

	/** Tiles the ring asked for but that have no imported asset (not built or not imported yet). */
	UFUNCTION(BlueprintPure, Category = "Rathayuga|Streaming")
	TArray<FString> GetMissingTileIds() const { return Missing.Array(); }

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Streaming")
	FString GetTierName() const { return Logic.GetTier().Name; }

	/** Runs one ring check now for this position (Unreal centimetres). */
	void UpdateFor(const FVector& LocationUE);

	/** The streamer of this world, or null. */
	static ARathayugaTileStreamer* Find(const UWorld* World);

	const FRathayugaTileStreamerLogic& GetLogic() const { return Logic; }

	virtual void Tick(float DeltaSeconds) override;

protected:
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;

private:
	FRathayugaTileStreamerLogic Logic;

	/** Tile actors in the level, by tile id (spawned or adopted). */
	UPROPERTY(Transient)
	TMap<FString, TObjectPtr<ARathayugaTileActor>> Loaded;

	TMap<FString, TSharedPtr<FStreamableHandle>> Pending;
	TSet<FString> Adopted;
	TSet<FString> Missing;
	float SinceUpdate = 0.f;
	bool bStarted = false;
	int32 OriginXKm = RathayugaCoords::DefaultOriginXKm;
	int32 OriginYKm = RathayugaCoords::DefaultOriginYKm;

	bool FocusLocation(FVector& OutLocation) const;
	void ApplyPlan(const FRathayugaStreamPlan& Plan);
	void RequestTile(const FString& TileId);
	void ReleaseTile(const FString& TileId);
	void OnTileDataLoaded(FString TileId);
	void SpawnTile(const FString& TileId, URathayugaTileData* TileAsset);
};

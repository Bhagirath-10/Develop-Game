// Which 1 km tiles must be in memory around the player (doc 14 B6). Pure logic, no engine objects: the
// ARathayugaTileStreamer actor carries out the plans. A C++ port of unity/.../World/TileStreamer.cs (the reference
// behaviour, tested by engine-tests/World/TileStreamerTests.cs; the same cases are in Tests/RathayugaTileStreamerTests.cpp).
//
// Rules:
//  - Load every tile of the ring around the player's tile (3 x 3 phone, 5 x 5 PC) and every pinned tile.
//  - Hysteresis: a tile outside the ring stays until its centre is more than UnloadDistanceKm (Chebyshev) from the player.
//  - Cap: never more than MaxResident tiles; the farthest tiles waiting to unload go first.
//  - Tiles that are not on the map are never asked for.
#pragma once

#include "CoreMinimal.h"
#include "RathayugaCoords.h"

/** Streaming settings of one platform (doc 14 B6.1). */
struct RATHAYUGA_API FRathayugaStreamTier
{
	FString Name = TEXT("phone");
	/** Tiles on each side of the player's tile: 1 = 3 x 3, 2 = 5 x 5. */
	int32 RingRadius = 1;
	/** How far past the ring a tile stays loaded, in metres (250 m). */
	double UnloadExtraM = 250.0;
	/** Most tiles in memory (ring + tiles waiting to unload). */
	int32 MaxResident = 15;
	/** Most tiles missions may pin at once. */
	int32 MaxPins = 4;

	int32 RingSide() const { return 2 * RingRadius + 1; }
	/** Load distance in km, tile centre to the centre of the player's tile (1.5 / 2.5). */
	double LoadDistanceKm() const { return static_cast<double>(RingRadius) + 0.5; }
	/** Unload distance in km, tile centre to the player (1.75 / 2.75). */
	double UnloadDistanceKm() const { return static_cast<double>(RingRadius) + 0.5 + UnloadExtraM / 1000.0; }
	/** False when the numbers cannot work (MaxResident smaller than the ring, negative values). */
	bool IsValid() const;

	/** All phones: 3 x 3, 1.5 / 1.75 km, 15 tiles, 4 pins. */
	static FRathayugaStreamTier Phone();
	/** PC: 5 x 5, 2.5 / 2.75 km, 35 tiles, 8 pins. */
	static FRathayugaStreamTier Pc();
	/** "pc" gives Pc, anything else Phone (the safe choice). */
	static FRathayugaStreamTier ForPlatform(const FString& Platform);
};

/** What the engine must do after one update. */
struct RATHAYUGA_API FRathayugaStreamPlan
{
	/** Tile ids to load, most urgent first (the player's tile, then tiles ahead, then the rest, then pinned tiles). */
	TArray<FString> Load;
	/** Tile ids to unload, sorted by id. */
	TArray<FString> Unload;
	/** The tile under the player, even if the map has no tile there. */
	FString PlayerTile;

	bool IsEmpty() const { return Load.Num() == 0 && Unload.Num() == 0; }
};

class RATHAYUGA_API FRathayugaTileStreamerLogic
{
public:
	/** TileExists(x, y): true when the map has a tile there. Unset = every tile exists. */
	explicit FRathayugaTileStreamerLogic(const FRathayugaStreamTier& InTier = FRathayugaStreamTier::Phone(), TFunction<bool(int32, int32)> InTileExists = TFunction<bool(int32, int32)>());

	/** Works out the plan for the player at this position and takes it as done. Empty when nothing changes. */
	FRathayugaStreamPlan Update(const FRathayugaWorldPos& Player);
	/** Fast travel, hero switch or a load: no hysteresis, everything outside the new ring (and not pinned) goes at once. */
	FRathayugaStreamPlan Teleport(const FRathayugaWorldPos& Player);
	/** Forgets every resident tile. */
	void Clear();

	/** Keeps these tiles loaded for an owner (a mission id) until Unpin. False (nothing changes) when more than MaxPins
	 *  different tiles would be pinned or an id is not "t_XX_YY". Pinning again for an owner replaces its pins. */
	bool Pin(const FString& PinOwner, const TArray<FString>& TileIds);
	void Unpin(const FString& PinOwner);

	TArray<FString> GetResident() const;
	int32 ResidentCount() const { return Resident.Num(); }
	bool IsResident(const FString& TileId) const { return Resident.Contains(TileId); }
	TArray<FString> GetPinnedTiles() const;
	bool IsPinned(const FString& TileId) const;
	/** The ring tile ids around a position that exist on the map. */
	TArray<FString> RingIds(const FRathayugaWorldPos& Player) const;
	const FRathayugaStreamTier& GetTier() const { return Tier; }
	void SetTier(const FRathayugaStreamTier& InTier) { Tier = InTier; }

	/** Direction of travel of the last update (km east, km north), zero when standing still. */
	double LastMoveX = 0.0;
	double LastMoveY = 0.0;

	/** Chebyshev distance in km from a position to the centre of tile (X, Y). */
	static double CentreDistanceKm(const FRathayugaWorldPos& P, int32 X, int32 Y);
	/** Sorts tile ids the way C# string.CompareOrdinal does. */
	static void SortOrdinal(TArray<FString>& Ids);

private:
	FRathayugaStreamPlan MakePlan(const FRathayugaWorldPos& Player, bool bTeleport);
	bool Exists(int32 X, int32 Y) const;
	int32 LoadGroup(const FIntPoint& T, bool bInRing, const FRathayugaWorldPos& Player) const;

	FRathayugaStreamTier Tier;
	TFunction<bool(int32, int32)> TileExists;
	TMap<FString, FIntPoint> Resident;
	TMap<FString, TArray<FString>> PinsByOwner;
	TOptional<FRathayugaWorldPos> LastPos;
};

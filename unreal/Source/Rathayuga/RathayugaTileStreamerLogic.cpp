// Tile ring logic: see RathayugaTileStreamerLogic.h (port of TileStreamer.cs).
#include "RathayugaTileStreamerLogic.h"

namespace RathayugaStreamLogicLocal
{
	double CentreDistanceSq(const FRathayugaWorldPos& P, const FIntPoint& T)
	{
		const double DX = static_cast<double>(T.X) + 0.5 - P.XKm;
		const double DY = static_cast<double>(T.Y) + 0.5 - P.YKm;
		return DX * DX + DY * DY;
	}

	/** Nearest first: by Chebyshev distance of the tile centres, then straight-line distance, then id. Negative = A first. */
	int32 CompareNearFirst(const FRathayugaWorldPos& P, const FString& A, const FIntPoint& TA, const FString& B, const FIntPoint& TB)
	{
		const double CA = FRathayugaTileStreamerLogic::CentreDistanceKm(P, TA.X, TA.Y);
		const double CB = FRathayugaTileStreamerLogic::CentreDistanceKm(P, TB.X, TB.Y);
		if (CA != CB)
		{
			return CA < CB ? -1 : 1;
		}
		const double SA = CentreDistanceSq(P, TA);
		const double SB = CentreDistanceSq(P, TB);
		if (SA != SB)
		{
			return SA < SB ? -1 : 1;
		}
		return A.Compare(B, ESearchCase::CaseSensitive);
	}
}

bool FRathayugaStreamTier::IsValid() const
{
	const int32 RingTiles = RingSide() * RingSide();
	return RingRadius >= 0 && UnloadExtraM >= 0.0 && MaxResident >= RingTiles && MaxPins >= 0;
}

FRathayugaStreamTier FRathayugaStreamTier::Phone()
{
	FRathayugaStreamTier T;
	T.Name = TEXT("phone");
	T.RingRadius = 1;
	T.UnloadExtraM = 250.0;
	T.MaxResident = 15;
	T.MaxPins = 4;
	return T;
}

FRathayugaStreamTier FRathayugaStreamTier::Pc()
{
	FRathayugaStreamTier T;
	T.Name = TEXT("pc");
	T.RingRadius = 2;
	T.UnloadExtraM = 250.0;
	T.MaxResident = 35;
	T.MaxPins = 8;
	return T;
}

FRathayugaStreamTier FRathayugaStreamTier::ForPlatform(const FString& Platform)
{
	return Platform.Equals(TEXT("pc"), ESearchCase::IgnoreCase) ? Pc() : Phone();
}

FRathayugaTileStreamerLogic::FRathayugaTileStreamerLogic(const FRathayugaStreamTier& InTier, TFunction<bool(int32, int32)> InTileExists)
	: Tier(InTier)
	, TileExists(MoveTemp(InTileExists))
{
}

bool FRathayugaTileStreamerLogic::Exists(int32 X, int32 Y) const
{
	return TileExists ? TileExists(X, Y) : true;
}

double FRathayugaTileStreamerLogic::CentreDistanceKm(const FRathayugaWorldPos& P, int32 X, int32 Y)
{
	return FMath::Max(FMath::Abs(static_cast<double>(X) + 0.5 - P.XKm), FMath::Abs(static_cast<double>(Y) + 0.5 - P.YKm));
}

void FRathayugaTileStreamerLogic::SortOrdinal(TArray<FString>& Ids)
{
	Ids.Sort([](const FString& A, const FString& B) { return A.Compare(B, ESearchCase::CaseSensitive) < 0; });
}

TArray<FString> FRathayugaTileStreamerLogic::GetResident() const
{
	TArray<FString> Ids;
	Resident.GetKeys(Ids);
	SortOrdinal(Ids);
	return Ids;
}

TArray<FString> FRathayugaTileStreamerLogic::GetPinnedTiles() const
{
	TSet<FString> All;
	for (const TPair<FString, TArray<FString>>& Kv : PinsByOwner)
	{
		for (const FString& Id : Kv.Value)
		{
			All.Add(Id);
		}
	}
	TArray<FString> Ids = All.Array();
	SortOrdinal(Ids);
	return Ids;
}

bool FRathayugaTileStreamerLogic::IsPinned(const FString& TileId) const
{
	for (const TPair<FString, TArray<FString>>& Kv : PinsByOwner)
	{
		if (Kv.Value.Contains(TileId))
		{
			return true;
		}
	}
	return false;
}

bool FRathayugaTileStreamerLogic::Pin(const FString& PinOwner, const TArray<FString>& TileIds)
{
	TArray<FString> Mine;
	for (const FString& Id : TileIds)
	{
		int32 X = 0;
		int32 Y = 0;
		if (!RathayugaCoords::ParseTileId(Id, X, Y))
		{
			return false;
		}
		Mine.AddUnique(Id);
	}
	TSet<FString> All;
	for (const FString& Id : Mine)
	{
		All.Add(Id);
	}
	for (const TPair<FString, TArray<FString>>& Kv : PinsByOwner)
	{
		if (Kv.Key != PinOwner)
		{
			for (const FString& Id : Kv.Value)
			{
				All.Add(Id);
			}
		}
	}
	if (All.Num() > Tier.MaxPins)
	{
		return false;
	}
	PinsByOwner.Add(PinOwner, Mine);
	return true;
}

void FRathayugaTileStreamerLogic::Unpin(const FString& PinOwner)
{
	PinsByOwner.Remove(PinOwner);
}

FRathayugaStreamPlan FRathayugaTileStreamerLogic::Update(const FRathayugaWorldPos& Player)
{
	return MakePlan(Player, false);
}

FRathayugaStreamPlan FRathayugaTileStreamerLogic::Teleport(const FRathayugaWorldPos& Player)
{
	LastPos.Reset();
	return MakePlan(Player, true);
}

void FRathayugaTileStreamerLogic::Clear()
{
	Resident.Reset();
	LastPos.Reset();
}

TArray<FString> FRathayugaTileStreamerLogic::RingIds(const FRathayugaWorldPos& Player) const
{
	TArray<FString> Ids;
	const int32 R = Tier.RingRadius;
	for (int32 Y = Player.TileY() - R; Y <= Player.TileY() + R; ++Y)
	{
		for (int32 X = Player.TileX() - R; X <= Player.TileX() + R; ++X)
		{
			if (Exists(X, Y))
			{
				Ids.Add(RathayugaCoords::MakeTileId(X, Y));
			}
		}
	}
	return Ids;
}

int32 FRathayugaTileStreamerLogic::LoadGroup(const FIntPoint& T, bool bInRing, const FRathayugaWorldPos& Player) const
{
	if (T.X == Player.TileX() && T.Y == Player.TileY())
	{
		return 0;
	}
	if (!bInRing)
	{
		return 3;
	}
	const double DX = static_cast<double>(T.X) + 0.5 - Player.XKm;
	const double DY = static_cast<double>(T.Y) + 0.5 - Player.YKm;
	const bool bMoving = LastMoveX != 0.0 || LastMoveY != 0.0;
	return (bMoving && DX * LastMoveX + DY * LastMoveY > 0.0) ? 1 : 2;
}

FRathayugaStreamPlan FRathayugaTileStreamerLogic::MakePlan(const FRathayugaWorldPos& Player, bool bTeleport)
{
	using namespace RathayugaStreamLogicLocal;

	FRathayugaStreamPlan Result;
	Result.PlayerTile = Player.TileId();
	const int32 PX = Player.TileX();
	const int32 PY = Player.TileY();

	// Direction of travel (only orders the loads).
	if (LastPos.IsSet())
	{
		LastMoveX = Player.XKm - LastPos.GetValue().XKm;
		LastMoveY = Player.YKm - LastPos.GetValue().YKm;
	}
	else
	{
		LastMoveX = 0.0;
		LastMoveY = 0.0;
	}
	LastPos = Player;

	// 1. Tiles we must have: the ring and the pins.
	TMap<FString, FIntPoint> Wanted;
	TSet<FString> Ring;
	const int32 R = Tier.RingRadius;
	for (int32 Y = PY - R; Y <= PY + R; ++Y)
	{
		for (int32 X = PX - R; X <= PX + R; ++X)
		{
			if (!Exists(X, Y))
			{
				continue;
			}
			const FString Id = RathayugaCoords::MakeTileId(X, Y);
			Wanted.Add(Id, FIntPoint(X, Y));
			Ring.Add(Id);
		}
	}
	for (const FString& Id : GetPinnedTiles())
	{
		int32 X = 0;
		int32 Y = 0;
		if (!RathayugaCoords::ParseTileId(Id, X, Y) || !Exists(X, Y))
		{
			continue;
		}
		Wanted.Add(Id, FIntPoint(X, Y));
	}

	// 2. Tiles already in memory that may stay a little longer (hysteresis).
	TArray<FString> Keep;
	for (const TPair<FString, FIntPoint>& Kv : Resident)
	{
		if (Wanted.Contains(Kv.Key))
		{
			continue;
		}
		if (!bTeleport && CentreDistanceKm(Player, Kv.Value.X, Kv.Value.Y) <= Tier.UnloadDistanceKm())
		{
			Keep.Add(Kv.Key);
		}
	}

	// 3. Cap: drop the farthest kept tiles first (ties by id, so the result is always the same).
	const int32 Room = FMath::Max(0, Tier.MaxResident - Wanted.Num());
	if (Keep.Num() > Room)
	{
		const TMap<FString, FIntPoint>& Res = Resident;
		Keep.Sort([&Player, &Res](const FString& A, const FString& B)
		{
			return CompareNearFirst(Player, A, Res.FindChecked(A), B, Res.FindChecked(B)) < 0;
		});
		Keep.SetNum(Room);
	}

	// 4. The plan.
	TMap<FString, FIntPoint> Next = Wanted;
	for (const FString& Id : Keep)
	{
		Next.Add(Id, Resident.FindChecked(Id));
	}
	for (const TPair<FString, FIntPoint>& Kv : Resident)
	{
		if (!Next.Contains(Kv.Key))
		{
			Result.Unload.Add(Kv.Key);
		}
	}
	SortOrdinal(Result.Unload);

	TArray<FString> ToLoad;
	for (const TPair<FString, FIntPoint>& Kv : Wanted)
	{
		if (!Resident.Contains(Kv.Key))
		{
			ToLoad.Add(Kv.Key);
		}
	}
	ToLoad.Sort([this, &Wanted, &Ring, &Player](const FString& A, const FString& B)
	{
		const FIntPoint& TA = Wanted.FindChecked(A);
		const FIntPoint& TB = Wanted.FindChecked(B);
		const int32 GA = LoadGroup(TA, Ring.Contains(A), Player);
		const int32 GB = LoadGroup(TB, Ring.Contains(B), Player);
		if (GA != GB)
		{
			return GA < GB;
		}
		return CompareNearFirst(Player, A, TA, B, TB) < 0;
	});
	Result.Load = MoveTemp(ToLoad);

	Resident = MoveTemp(Next);
	return Result;
}

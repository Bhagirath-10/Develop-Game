// Keeps the tiles around the player in memory: see RathayugaTileStreamer.h.
#include "RathayugaTileStreamer.h"
#include "Rathayuga.h"
#include "RathayugaDataSubsystem.h"
#include "RathayugaTileActor.h"
#include "RathayugaTileData.h"
#include "Engine/AssetManager.h"
#include "Engine/GameInstance.h"
#include "Engine/StreamableManager.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"

ARathayugaTileStreamer::ARathayugaTileStreamer()
{
	PrimaryActorTick.bCanEverTick = true;
	PrimaryActorTick.TickInterval = 0.f;
	SetCanBeDamaged(false);
}

ARathayugaTileStreamer* ARathayugaTileStreamer::Find(const UWorld* World)
{
	if (World == nullptr)
	{
		return nullptr;
	}
	for (TActorIterator<ARathayugaTileStreamer> It(const_cast<UWorld*>(World)); It; ++It)
	{
		return *It;
	}
	return nullptr;
}

void ARathayugaTileStreamer::BeginPlay()
{
	Super::BeginPlay();

	const FRathayugaStreamTier Tier = RathayugaPlatform::IsPhoneTier() ? FRathayugaStreamTier::Phone() : FRathayugaStreamTier::Pc();

	// Which tiles exist: the tile list of regions.json when the game data is there.
	TSet<FIntPoint> OnMap;
	const UGameInstance* GI = GetGameInstance();
	const URathayugaDataSubsystem* DataSub = GI != nullptr ? GI->GetSubsystem<URathayugaDataSubsystem>() : nullptr;
	if (DataSub != nullptr && DataSub->IsDataLoaded())
	{
		const FRathayugaGameData& GameData = DataSub->GetData();
		OriginXKm = GameData.OriginXKm;
		OriginYKm = GameData.OriginYKm;
		for (const FRathayugaTileInfo& T : GameData.Tiles)
		{
			OnMap.Add(FIntPoint(T.X, T.Y));
		}
	}
	if (bOnlyTilesOnMap && OnMap.Num() > 0)
	{
		Logic = FRathayugaTileStreamerLogic(Tier, [OnMap](int32 X, int32 Y) { return OnMap.Contains(FIntPoint(X, Y)); });
	}
	else
	{
		Logic = FRathayugaTileStreamerLogic(Tier);
	}

	// Tiles already in the level stay where they are and count as loaded.
	for (TActorIterator<ARathayugaTileActor> It(GetWorld()); It; ++It)
	{
		ARathayugaTileActor* TileActor = *It;
		const FString Id = TileActor->GetTileId();
		if (!Id.IsEmpty() && !Loaded.Contains(Id))
		{
			Loaded.Add(Id, TileActor);
			Adopted.Add(Id);
		}
	}
	UE_LOG(LogRathayuga, Display, TEXT("Tile streamer: tier %s (ring %d x %d, max %d), %d tiles on the map, %d placed in the level"),
		*Tier.Name, Tier.RingSide(), Tier.RingSide(), Tier.MaxResident, OnMap.Num(), Adopted.Num());
}

void ARathayugaTileStreamer::EndPlay(const EEndPlayReason::Type EndPlayReason)
{
	for (TPair<FString, TSharedPtr<FStreamableHandle>>& Kv : Pending)
	{
		if (Kv.Value.IsValid())
		{
			Kv.Value->CancelHandle();
		}
	}
	Pending.Reset();
	TArray<FString> Ids;
	Loaded.GetKeys(Ids);
	for (const FString& Id : Ids)
	{
		ReleaseTile(Id);
	}
	Loaded.Reset();
	Logic.Clear();
	Super::EndPlay(EndPlayReason);
}

bool ARathayugaTileStreamer::FocusLocation(FVector& OutLocation) const
{
	const UWorld* World = GetWorld();
	const APlayerController* PC = World != nullptr ? World->GetFirstPlayerController() : nullptr;
	if (PC == nullptr)
	{
		return false;
	}
	if (const APawn* P = PC->GetPawn())
	{
		OutLocation = P->GetActorLocation();
		return true;
	}
	if (PC->PlayerCameraManager != nullptr)
	{
		OutLocation = PC->PlayerCameraManager->GetCameraLocation();
		return true;
	}
	return false;
}

void ARathayugaTileStreamer::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (!bStreamingEnabled)
	{
		return;
	}
	SinceUpdate += DeltaSeconds;
	if (bStarted && SinceUpdate < UpdateIntervalS)
	{
		return;
	}
	FVector Focus;
	if (!FocusLocation(Focus))
	{
		return;
	}
	SinceUpdate = 0.f;
	if (!bStarted)
	{
		bStarted = true;
		JumpStreamingTo(Focus);
		return;
	}
	UpdateFor(Focus);
}

void ARathayugaTileStreamer::UpdateFor(const FVector& LocationUE)
{
	ApplyPlan(Logic.Update(RathayugaCoords::UEToWorld(LocationUE, OriginXKm, OriginYKm)));
}

void ARathayugaTileStreamer::JumpStreamingTo(const FVector& LocationUE)
{
	bStarted = true;
	ApplyPlan(Logic.Teleport(RathayugaCoords::UEToWorld(LocationUE, OriginXKm, OriginYKm)));
}

bool ARathayugaTileStreamer::PinTiles(const FString& PinOwner, const TArray<FString>& TileIds)
{
	return Logic.Pin(PinOwner, TileIds);
}

void ARathayugaTileStreamer::UnpinTiles(const FString& PinOwner)
{
	Logic.Unpin(PinOwner);
}

TArray<FString> ARathayugaTileStreamer::GetLoadedTileIds() const
{
	TArray<FString> Ids;
	Loaded.GetKeys(Ids);
	FRathayugaTileStreamerLogic::SortOrdinal(Ids);
	return Ids;
}

void ARathayugaTileStreamer::ApplyPlan(const FRathayugaStreamPlan& Plan)
{
	for (const FString& Id : Plan.Unload)
	{
		ReleaseTile(Id);
	}
	for (const FString& Id : Plan.Load)
	{
		RequestTile(Id);
	}
	if (!Plan.IsEmpty())
	{
		UE_LOG(LogRathayuga, Verbose, TEXT("Streaming at %s: +%d -%d, %d tiles in the level"), *Plan.PlayerTile, Plan.Load.Num(), Plan.Unload.Num(), Loaded.Num());
	}
}

void ARathayugaTileStreamer::RequestTile(const FString& TileId)
{
	if (Loaded.Contains(TileId) || Pending.Contains(TileId) || Missing.Contains(TileId))
	{
		return;
	}
	const FSoftObjectPath Path = URathayugaTileData::AssetPathFor(TileId);
	if (URathayugaTileData* Already = Cast<URathayugaTileData>(Path.ResolveObject()))
	{
		SpawnTile(TileId, Already);
		return;
	}
	FStreamableManager& Streamable = UAssetManager::GetStreamableManager();
	TSharedPtr<FStreamableHandle> Handle = Streamable.RequestAsyncLoad(Path,
		FStreamableDelegate::CreateUObject(this, &ARathayugaTileStreamer::OnTileDataLoaded, TileId),
		FStreamableManager::AsyncLoadHighPriority);
	if (Loaded.Contains(TileId) || Missing.Contains(TileId))
	{
		return; // The delegate already ran inside RequestAsyncLoad.
	}
	if (Handle.IsValid() && !Handle->HasLoadCompleted())
	{
		Pending.Add(TileId, Handle);
	}
	else
	{
		OnTileDataLoaded(TileId);
	}
}

void ARathayugaTileStreamer::OnTileDataLoaded(FString TileId)
{
	Pending.Remove(TileId);
	if (!Logic.IsResident(TileId) || Loaded.Contains(TileId) || Missing.Contains(TileId))
	{
		return; // The player moved on before the asset arrived.
	}
	URathayugaTileData* TileAsset = Cast<URathayugaTileData>(URathayugaTileData::AssetPathFor(TileId).ResolveObject());
	if (TileAsset == nullptr)
	{
		Missing.Add(TileId);
		UE_LOG(LogRathayuga, Warning, TEXT("Tile %s has no imported asset (%s): run unreal/Scripts/import_assets.py with this tile"),
			*TileId, *URathayugaTileData::AssetPathFor(TileId).ToString());
		return;
	}
	SpawnTile(TileId, TileAsset);
}

void ARathayugaTileStreamer::SpawnTile(const FString& TileId, URathayugaTileData* TileAsset)
{
	UWorld* World = GetWorld();
	if (World == nullptr)
	{
		return;
	}
	int32 TX = TileAsset->TileX;
	int32 TY = TileAsset->TileY;
	if (TX == 0 && TY == 0)
	{
		RathayugaCoords::ParseTileId(TileId, TX, TY);
	}
	const FTransform At(FRotator::ZeroRotator, RathayugaCoords::TileOriginUE(TX, TY, OriginXKm, OriginYKm));
	ARathayugaTileActor* TileActor = World->SpawnActorDeferred<ARathayugaTileActor>(ARathayugaTileActor::StaticClass(), At, this, nullptr,
		ESpawnActorCollisionHandlingMethod::AlwaysSpawn);
	if (TileActor == nullptr)
	{
		return;
	}
	TileActor->TileData = TileAsset;
	TileActor->bSpawnedByStreamer = true;
	TileActor->FinishSpawning(At);
	Loaded.Add(TileId, TileActor);
}

void ARathayugaTileStreamer::ReleaseTile(const FString& TileId)
{
	if (TSharedPtr<FStreamableHandle>* Handle = Pending.Find(TileId))
	{
		if (Handle->IsValid())
		{
			(*Handle)->CancelHandle();
		}
		Pending.Remove(TileId);
	}
	if (Adopted.Contains(TileId))
	{
		return; // Placed in the map: stays.
	}
	TObjectPtr<ARathayugaTileActor> TileActor;
	if (Loaded.RemoveAndCopyValue(TileId, TileActor) && TileActor != nullptr)
	{
		TileActor->Destroy();
	}
}

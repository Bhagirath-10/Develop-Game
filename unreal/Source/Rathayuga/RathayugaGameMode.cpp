// The game mode of the open world: see RathayugaGameMode.h.
#include "RathayugaGameMode.h"
#include "Rathayuga.h"
#include "RathayugaCharacter.h"
#include "RathayugaCoords.h"
#include "RathayugaDataSubsystem.h"
#include "RathayugaEnvironment.h"
#include "RathayugaPlayerController.h"
#include "RathayugaShots.h"
#include "RathayugaTileActor.h"
#include "RathayugaTileStreamer.h"
#include "Dom/JsonObject.h"
#include "Dom/JsonValue.h"
#include "Engine/GameInstance.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerStart.h"
#include "GameFramework/PlayerController.h"
#include "HAL/PlatformMisc.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "Serialization/JsonSerializer.h"
#include "Serialization/JsonWriter.h"
#include "TimerManager.h"

ARathayugaGameMode::ARathayugaGameMode()
{
	DefaultPawnClass = ARathayugaCharacter::StaticClass();
	PlayerControllerClass = ARathayugaPlayerController::StaticClass();
}

FVector ARathayugaGameMode::GetStartLocationUE() const
{
	int32 OX = RathayugaCoords::DefaultOriginXKm;
	int32 OY = RathayugaCoords::DefaultOriginYKm;
	const UGameInstance* GI = GetGameInstance();
	if (const URathayugaDataSubsystem* DataSub = GI != nullptr ? GI->GetSubsystem<URathayugaDataSubsystem>() : nullptr)
	{
		if (DataSub->IsDataLoaded())
		{
			OX = DataSub->GetData().OriginXKm;
			OY = DataSub->GetData().OriginYKm;
		}
	}
	return RathayugaCoords::WorldToUE(FRathayugaWorldPos(StartXKm, StartYKm, StartWaitHeightM), OX, OY);
}

void ARathayugaGameMode::InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage)
{
	Super::InitGame(MapName, Options, ErrorMessage);
	if (FParse::Value(FCommandLine::Get(), TEXT("RathayugaSmokeTest="), SmokeSeconds) && SmokeSeconds > 0.f)
	{
		if (!FParse::Value(FCommandLine::Get(), TEXT("RathayugaSmokeOut="), SmokeOutPath))
		{
			SmokeOutPath = FPaths::Combine(FPaths::ProjectSavedDir(), TEXT("RathayugaSmoke.json"));
		}
		UE_LOG(LogRathayuga, Display, TEXT("Smoke test: running %.1f s, report to %s"), SmokeSeconds, *SmokeOutPath);
	}
}

void ARathayugaGameMode::EnsureWorldActors()
{
	UWorld* World = GetWorld();
	if (World == nullptr)
	{
		return;
	}
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (ARathayugaTileStreamer::Find(World) == nullptr)
	{
		World->SpawnActor<ARathayugaTileStreamer>(ARathayugaTileStreamer::StaticClass(), FTransform::Identity, Params);
	}
	bool bHasEnvironment = false;
	for (TActorIterator<ARathayugaEnvironment> It(World); It; ++It)
	{
		bHasEnvironment = true;
		break;
	}
	if (!bHasEnvironment)
	{
		World->SpawnActor<ARathayugaEnvironment>(ARathayugaEnvironment::StaticClass(), FTransform::Identity, Params);
	}
}

void ARathayugaGameMode::StartPlay()
{
	EnsureWorldActors();
	Super::StartPlay();
	if (SmokeSeconds > 0.f)
	{
		GetWorldTimerManager().SetTimer(SmokeTimer, this, &ARathayugaGameMode::FinishSmokeTest, SmokeSeconds, false);
	}
	if (ARathayugaShotDirector::IsRequested())
	{
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		GetWorld()->SpawnActor<ARathayugaShotDirector>(ARathayugaShotDirector::StaticClass(), FTransform::Identity, Params);
	}
}

void ARathayugaGameMode::RestartPlayer(AController* NewPlayer)
{
	if (NewPlayer == nullptr || NewPlayer->IsPendingKillPending())
	{
		return;
	}
	bool bHasPlayerStart = false;
	for (TActorIterator<APlayerStart> It(GetWorld()); It; ++It)
	{
		bHasPlayerStart = true;
		break;
	}
	if (bHasPlayerStart)
	{
		Super::RestartPlayer(NewPlayer);
		return;
	}
	const FTransform At(FRotator::ZeroRotator, GetStartLocationUE());
	RestartPlayerAtTransform(NewPlayer, At);
}

void ARathayugaGameMode::FinishSmokeTest()
{
	UWorld* World = GetWorld();
	const APlayerController* PC = World != nullptr ? World->GetFirstPlayerController() : nullptr;
	const ARathayugaCharacter* Hero = PC != nullptr ? Cast<ARathayugaCharacter>(PC->GetPawn()) : nullptr;
	const ARathayugaTileStreamer* Streamer = ARathayugaTileStreamer::Find(World);
	const UGameInstance* GI = GetGameInstance();
	const URathayugaDataSubsystem* DataSub = GI != nullptr ? GI->GetSubsystem<URathayugaDataSubsystem>() : nullptr;

	int32 TileActors = 0;
	int32 BuiltInstances = 0;
	if (World != nullptr)
	{
		for (TActorIterator<ARathayugaTileActor> It(World); It; ++It)
		{
			++TileActors;
			BuiltInstances += It->GetBuiltInstanceCount();
		}
	}

	const TSharedRef<FJsonObject> Report = MakeShared<FJsonObject>();
	const bool bGrounded = Hero != nullptr && Hero->IsPlacedOnGround();
	Report->SetBoolField(TEXT("pawn"), Hero != nullptr);
	Report->SetBoolField(TEXT("grounded"), bGrounded);
	Report->SetBoolField(TEXT("hero_mesh"), Hero != nullptr && Hero->HasHeroMesh());
	Report->SetBoolField(TEXT("data_loaded"), DataSub != nullptr && DataSub->IsDataLoaded());
	Report->SetNumberField(TEXT("characters"), DataSub != nullptr ? DataSub->GetCharacterCount() : 0);
	Report->SetNumberField(TEXT("missions"), DataSub != nullptr ? DataSub->GetMissionCount() : 0);
	Report->SetNumberField(TEXT("tiles_loaded"), Streamer != nullptr ? Streamer->GetLoadedTileCount() : 0);
	Report->SetNumberField(TEXT("tile_actors"), TileActors);
	Report->SetNumberField(TEXT("instances"), BuiltInstances);
	Report->SetStringField(TEXT("tier"), Streamer != nullptr ? Streamer->GetTierName() : FString());
	if (Hero != nullptr)
	{
		const FRathayugaWorldPos P = RathayugaCoords::UEToWorld(Hero->GetActorLocation());
		Report->SetNumberField(TEXT("x_km"), P.XKm);
		Report->SetNumberField(TEXT("y_km"), P.YKm);
		Report->SetNumberField(TEXT("z_m"), P.ZM);
	}
	TArray<TSharedPtr<FJsonValue>> MissingIds;
	if (Streamer != nullptr)
	{
		for (const FString& Id : Streamer->GetMissingTileIds())
		{
			MissingIds.Add(MakeShared<FJsonValueString>(Id));
		}
	}
	Report->SetArrayField(TEXT("missing_tiles"), MissingIds);
	const bool bOk = bGrounded && DataSub != nullptr && DataSub->IsDataLoaded() && TileActors > 0;
	Report->SetBoolField(TEXT("ok"), bOk);

	FString Text;
	const TSharedRef<TJsonWriter<>> Writer = TJsonWriterFactory<>::Create(&Text);
	FJsonSerializer::Serialize(Report, Writer);
	FFileHelper::SaveStringToFile(Text, *SmokeOutPath);
	UE_LOG(LogRathayuga, Display, TEXT("Smoke test %s: %s"), bOk ? TEXT("passed") : TEXT("FAILED"), *Text);
	FPlatformMisc::RequestExit(false);
}

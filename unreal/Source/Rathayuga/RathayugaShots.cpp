// Screenshot mode for CI: see RathayugaShots.h.
#include "RathayugaShots.h"
#include "Rathayuga.h"
#include "RathayugaCharacter.h"
#include "RathayugaCoords.h"
#include "RathayugaDataSubsystem.h"
#include "RathayugaEnvironment.h"
#include "RathayugaTileActor.h"
#include "RathayugaTileStreamer.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/PrimitiveComponent.h"
#include "ContentStreaming.h"
#include "Engine/Engine.h"
#include "Engine/GameInstance.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"
#include "HAL/FileManager.h"
#include "HAL/IConsoleManager.h"
#include "HAL/PlatformMisc.h"
#include "HAL/PlatformTime.h"
#include "Misc/App.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "RHI.h"
#include "RHIGlobals.h"
#include "Serialization/JsonSerializer.h"
#include "Serialization/JsonWriter.h"
#include "UObject/UObjectGlobals.h"
#include "UnrealClient.h"

namespace RathayugaShotsLocal
{
	/** Frames in a row the world must look ready before the warm-up starts. */
	constexpr int32 StableFramesNeeded = 10;

	/** The console variables that decide what the pictures look like (written to the report as they are). */
	const TCHAR* const SettingCVars[] = {
		TEXT("sg.ResolutionQuality"),
		TEXT("sg.ViewDistanceQuality"),
		TEXT("sg.AntiAliasingQuality"),
		TEXT("sg.ShadowQuality"),
		TEXT("sg.GlobalIlluminationQuality"),
		TEXT("sg.ReflectionQuality"),
		TEXT("sg.PostProcessQuality"),
		TEXT("sg.TextureQuality"),
		TEXT("sg.EffectsQuality"),
		TEXT("sg.FoliageQuality"),
		TEXT("sg.ShadingQuality"),
		TEXT("r.DynamicGlobalIlluminationMethod"),
		TEXT("r.ReflectionMethod"),
		TEXT("r.Lumen.DiffuseIndirect.Allow"),
		TEXT("r.Lumen.Reflections.Allow"),
		TEXT("r.Shadow.Virtual.Enable"),
		TEXT("r.Nanite"),
		TEXT("r.AntiAliasingMethod"),
		TEXT("r.ScreenPercentage"),
		TEXT("r.ViewDistanceScale"),
		TEXT("r.Tonemapper.Quality"),
		TEXT("r.SkyLight.RealTimeReflectionCapture")
	};

	int32 CVarInt(const TCHAR* Name, int32 Fallback)
	{
		const IConsoleVariable* Var = IConsoleManager::Get().FindConsoleVariable(Name);
		return Var != nullptr ? Var->GetInt() : Fallback;
	}

	FString FeatureLevelName()
	{
		switch (GMaxRHIFeatureLevel)
		{
		case ERHIFeatureLevel::ES3_1:
			return TEXT("ES3_1");
		case ERHIFeatureLevel::SM5:
			return TEXT("SM5");
		case ERHIFeatureLevel::SM6:
			return TEXT("SM6");
		default:
			return FString::Printf(TEXT("level %d"), static_cast<int32>(GMaxRHIFeatureLevel));
		}
	}

	FRathayugaShotView MakeView(const TCHAR* Name, const TCHAR* Note, double CamX, double CamY, float CamUp, double LookX, double LookY, float LookUp, float Fov)
	{
		FRathayugaShotView View;
		View.Name = Name;
		View.Note = Note;
		View.CamXKm = CamX;
		View.CamYKm = CamY;
		View.CamUpM = CamUp;
		View.LookXKm = LookX;
		View.LookYKm = LookY;
		View.LookUpM = LookUp;
		View.FovDeg = Fov;
		return View;
	}
}

ARathayugaShotDirector::ARathayugaShotDirector()
{
	PrimaryActorTick.bCanEverTick = true;
	PrimaryActorTick.bStartWithTickEnabled = true;
	PrimaryActorTick.bTickEvenWhenPaused = true;
	PrimaryActorTick.TickGroup = TG_PostUpdateWork;
}

bool ARathayugaShotDirector::IsRequested()
{
	FString Dir;
	return FParse::Value(FCommandLine::Get(), TEXT("RathayugaShots="), Dir) && !Dir.IsEmpty();
}

TArray<FRathayugaShotView> ARathayugaShotDirector::DefaultViews()
{
	using namespace RathayugaShotsLocal;
	// Places (regions.json, locations.json): the start 8.68, 9.28 km beside the school of arms of Drona (8.70, 9.30);
	// Hastinapura around 9.0, 9.4 km with its main street running north-south through x = 9.0 km and the market in it
	// south of the palace. The default tiles are t_08_09 and t_09_09 (x 8..10 km, y 9..10 km).
	TArray<FRathayugaShotView> Out;

	FRathayugaShotView Follow;
	Follow.Name = TEXT("follow_start");
	Follow.Note = TEXT("the hero's own follow camera at the start (school of arms), looking north-east over the school towards the town");
	Follow.bFollowHero = true;
	Follow.LookXKm = 8.80;
	Follow.LookYKm = 9.34;
	Follow.LookUpM = 2.f;
	Follow.FollowPitchDeg = -8.f;
	Out.Add(Follow);

	Out.Add(MakeView(TEXT("school_three_quarter"), TEXT("3/4 view from 30 m up, south-west of the school of arms, over the school to the houses"),
		8.645, 9.250, 30.f, 8.705, 9.305, 2.f, 70.f));
	Out.Add(MakeView(TEXT("main_street"), TEXT("street level in the main street of Hastinapura, looking north along the market towards the palace"),
		8.9935, 9.255, 1.8f, 8.997, 9.420, 5.f, 75.f));
	Out.Add(MakeView(TEXT("town_wide"), TEXT("the town from 230 m up, south-west of it, looking north-east over both tiles"),
		8.560, 9.060, 230.f, 9.020, 9.460, 0.f, 75.f));

	FRathayugaShotView Evening = MakeView(TEXT("school_evening"), TEXT("the 3/4 view over the school again with a low evening sun from the west-north-west"),
		8.645, 9.250, 30.f, 8.705, 9.305, 2.f, 70.f);
	Evening.SunElevationDeg = 7.f;
	Evening.SunAzimuthDeg = 200.f;
	Out.Add(Evening);
	return Out;
}

void ARathayugaShotDirector::BeginPlay()
{
	Super::BeginPlay();
	const TCHAR* Cmd = FCommandLine::Get();
	FParse::Value(Cmd, TEXT("RathayugaShots="), OutDir);
	OutDir = FPaths::ConvertRelativePathToFull(OutDir);
	FParse::Value(Cmd, TEXT("RathayugaShotsWarmup="), WarmupFrames);
	FParse::Value(Cmd, TEXT("RathayugaShotsFrames="), FramesPerView);
	float SettleS = static_cast<float>(SettleSeconds);
	if (FParse::Value(Cmd, TEXT("RathayugaShotsSettleSeconds="), SettleS))
	{
		SettleSeconds = FMath::Max(10.0, static_cast<double>(SettleS));
	}
	float MaxMinutes = static_cast<float>(MaxSeconds / 60.0);
	if (FParse::Value(Cmd, TEXT("RathayugaShotsMaxMinutes="), MaxMinutes))
	{
		MaxSeconds = FMath::Max(1.0, static_cast<double>(MaxMinutes)) * 60.0;
	}
	FParse::Value(Cmd, TEXT("RathayugaShotsLabel="), Label);
	WarmupFrames = FMath::Max(0, WarmupFrames);
	FramesPerView = FMath::Max(2, FramesPerView);
	IFileManager::Get().MakeDirectory(*OutDir, true);

	Views = DefaultViews();
	if (const ARathayugaEnvironment* Env = FindEnvironment())
	{
		DefaultSunElevationDeg = Env->SunElevationDeg;
		DefaultSunAzimuthDeg = Env->SunAzimuthDeg;
	}
	StartWall = FPlatformTime::Seconds();
	LastWall = StartWall;
	PhaseStartWall = StartWall;
	UE_LOG(LogRathayuga, Display, TEXT("Shots: %d views to %s (warm-up %d frames, %d frames per view, settle up to %.0f s, stop after %.0f min)"),
		Views.Num(), *OutDir, WarmupFrames, FramesPerView, SettleSeconds, MaxSeconds / 60.0);
	WriteReport(false, TEXT("started"));
}

ARathayugaEnvironment* ARathayugaShotDirector::FindEnvironment() const
{
	UWorld* World = GetWorld();
	if (World == nullptr)
	{
		return nullptr;
	}
	TActorIterator<ARathayugaEnvironment> It(World);
	return It ? *It : nullptr;
}

bool ARathayugaShotDirector::IsWorldReady(FString& OutState) const
{
	UWorld* World = GetWorld();
	const APlayerController* PC = World != nullptr ? World->GetFirstPlayerController() : nullptr;
	const ARathayugaCharacter* Hero = PC != nullptr ? Cast<ARathayugaCharacter>(PC->GetPawn()) : nullptr;
	const ARathayugaTileStreamer* Streamer = ARathayugaTileStreamer::Find(World);
	int32 TileActors = 0;
	int32 Unbuilt = 0;
	if (World != nullptr)
	{
		for (TActorIterator<ARathayugaTileActor> It(World); It; ++It)
		{
			++TileActors;
			if (!It->IsBuilt())
			{
				++Unbuilt;
			}
		}
	}
	const bool bGrounded = Hero != nullptr && Hero->IsPlacedOnGround();
	const int32 LoadedTiles = Streamer != nullptr ? Streamer->GetLoadedTileCount() : 0;
	const int32 PendingTiles = Streamer != nullptr ? Streamer->GetPendingTileCount() : 0;
	const bool bLoading = IsAsyncLoading();
	OutState = FString::Printf(TEXT("hero %s, on the ground %s, tiles loaded %d, pending %d, tile actors %d (%d not built), packages loading %s"),
		Hero != nullptr ? TEXT("yes") : TEXT("no"), bGrounded ? TEXT("yes") : TEXT("no"), LoadedTiles, PendingTiles, TileActors, Unbuilt,
		bLoading ? TEXT("yes") : TEXT("no"));
	return bGrounded && LoadedTiles > 0 && PendingTiles == 0 && TileActors > 0 && Unbuilt == 0 && !bLoading;
}

double ARathayugaShotDirector::GroundZCm(const FVector& AtUE, bool& bFound) const
{
	bFound = false;
	double Best = 0.0;
	UWorld* World = GetWorld();
	if (World == nullptr)
	{
		return Best;
	}
	const FVector From(AtUE.X, AtUE.Y, 1000000.0);
	const FVector To(AtUE.X, AtUE.Y, -1000000.0);
	FCollisionQueryParams Params(SCENE_QUERY_STAT(RathayugaShotGround), true);
	// Only the tiles' ground meshes (components "Terrain_N" of ARathayugaTileActor): a camera must not stand on a roof.
	for (TActorIterator<ARathayugaTileActor> It(World); It; ++It)
	{
		TInlineComponentArray<UPrimitiveComponent*> Prims(*It);
		for (UPrimitiveComponent* Prim : Prims)
		{
			FHitResult Hit;
			if (Prim != nullptr && Prim->GetName().StartsWith(TEXT("Terrain")) && Prim->LineTraceComponent(Hit, From, To, Params))
			{
				Best = bFound ? FMath::Max(Best, static_cast<double>(Hit.ImpactPoint.Z)) : static_cast<double>(Hit.ImpactPoint.Z);
				bFound = true;
			}
		}
	}
	if (!bFound)
	{
		FHitResult Hit;
		const APlayerController* PC = World->GetFirstPlayerController();
		if (const APawn* Pawn = PC != nullptr ? PC->GetPawn() : nullptr)
		{
			Params.AddIgnoredActor(Pawn);
		}
		if (World->LineTraceSingleByChannel(Hit, From, To, ECC_Visibility, Params))
		{
			Best = static_cast<double>(Hit.ImpactPoint.Z);
			bFound = true;
		}
	}
	return Best;
}

FVector ARathayugaShotDirector::WorldPointUE(double XKm, double YKm, float UpM, bool& bGround) const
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
	FVector P = RathayugaCoords::WorldToUE(FRathayugaWorldPos(XKm, YKm, 0.f), OX, OY);
	P.Z = GroundZCm(P, bGround) + static_cast<double>(UpM) * RathayugaCoords::CmPerM;
	return P;
}

void ARathayugaShotDirector::PlaceView(const FRathayugaShotView& View)
{
	UWorld* World = GetWorld();
	APlayerController* PC = World != nullptr ? World->GetFirstPlayerController() : nullptr;
	ARathayugaCharacter* Hero = PC != nullptr ? Cast<ARathayugaCharacter>(PC->GetPawn()) : nullptr;
	CurrentView = MakeShared<FJsonObject>();
	CurrentView->SetStringField(TEXT("name"), View.Name);
	CurrentView->SetStringField(TEXT("note"), View.Note);

	// Sun: the view's own, or the environment's normal one.
	ARathayugaEnvironment* Env = FindEnvironment();
	const bool bCustomSun = View.SunElevationDeg >= 0.f;
	const float Elevation = bCustomSun ? View.SunElevationDeg : DefaultSunElevationDeg;
	const float Azimuth = bCustomSun ? View.SunAzimuthDeg : DefaultSunAzimuthDeg;
	if (Env != nullptr)
	{
		Env->SetSun(Elevation, Azimuth);
	}
	const TSharedRef<FJsonObject> Sun = MakeShared<FJsonObject>();
	Sun->SetNumberField(TEXT("elevation_deg"), Elevation);
	Sun->SetNumberField(TEXT("azimuth_deg"), Azimuth);
	Sun->SetBoolField(TEXT("game_default"), !bCustomSun);
	Sun->SetBoolField(TEXT("environment_found"), Env != nullptr);
	CurrentView->SetObjectField(TEXT("sun"), Sun);

	bool bLookGround = false;
	const FVector Look = WorldPointUE(View.LookXKm, View.LookYKm, View.LookUpM, bLookGround);
	FVector CamLoc = FVector::ZeroVector;
	FRotator CamRot = FRotator::ZeroRotator;
	float Fov = View.FovDeg;
	bool bCamGround = false;
	FString Mode;
	if (View.bFollowHero && Hero != nullptr && PC != nullptr)
	{
		const FVector HeroLoc = Hero->GetActorLocation();
		const double Yaw = (Look - HeroLoc).Rotation().Yaw;
		Hero->SetActorRotation(FRotator(0.0, Yaw, 0.0));
		PC->SetControlRotation(FRotator(static_cast<double>(View.FollowPitchDeg), Yaw, 0.0));
		PC->SetViewTarget(Hero);
		CamLoc = HeroLoc;
		CamRot = FRotator(static_cast<double>(View.FollowPitchDeg), Yaw, 0.0);
		Fov = Hero->BaseFovDeg;
		bCamGround = Hero->IsPlacedOnGround();
		Mode = TEXT("follow camera of the hero");
	}
	else
	{
		if (View.bFollowHero)
		{
			Mode = TEXT("free camera (no hero to follow)");
			CamLoc = Look + FVector(-420.0, 420.0, 150.0);
			bCamGround = bLookGround;
		}
		else
		{
			Mode = TEXT("free camera");
			CamLoc = WorldPointUE(View.CamXKm, View.CamYKm, View.CamUpM, bCamGround);
		}
		CamRot = (Look - CamLoc).Rotation();
		if (ShotCamera == nullptr && World != nullptr)
		{
			FActorSpawnParameters Params;
			Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
			ShotCamera = World->SpawnActor<ACameraActor>(ACameraActor::StaticClass(), CamLoc, CamRot, Params);
		}
		if (ShotCamera != nullptr)
		{
			ShotCamera->SetActorLocationAndRotation(CamLoc, CamRot);
			if (UCameraComponent* Cam = ShotCamera->GetCameraComponent())
			{
				Cam->SetFieldOfView(Fov);
				Cam->SetConstraintAspectRatio(false);
			}
			if (PC != nullptr)
			{
				PC->SetViewTarget(ShotCamera);
			}
		}
	}
	if (PC != nullptr && PC->PlayerCameraManager != nullptr)
	{
		PC->PlayerCameraManager->SetGameCameraCutThisFrame();
	}

	const FRathayugaWorldPos CamWorld = RathayugaCoords::UEToWorld(CamLoc);
	const TSharedRef<FJsonObject> Camera = MakeShared<FJsonObject>();
	Camera->SetStringField(TEXT("mode"), Mode);
	Camera->SetNumberField(TEXT("x_km"), CamWorld.XKm);
	Camera->SetNumberField(TEXT("y_km"), CamWorld.YKm);
	Camera->SetNumberField(TEXT("z_m"), CamWorld.ZM);
	Camera->SetNumberField(TEXT("pitch_deg"), CamRot.Pitch);
	Camera->SetNumberField(TEXT("yaw_deg"), CamRot.Yaw);
	Camera->SetNumberField(TEXT("fov_deg"), Fov);
	Camera->SetBoolField(TEXT("ground_found_under_camera"), bCamGround);
	Camera->SetBoolField(TEXT("ground_found_under_target"), bLookGround);
	CurrentView->SetObjectField(TEXT("camera"), Camera);
	UE_LOG(LogRathayuga, Display, TEXT("Shots: view %d/%d %s: %s at %.3f, %.3f km, %.1f m, pitch %.1f, yaw %.1f, fov %.0f, sun %.0f/%.0f"),
		ViewIndex + 1, Views.Num(), *View.Name, *Mode, CamWorld.XKm, CamWorld.YKm, CamWorld.ZM, CamRot.Pitch, CamRot.Yaw, Fov, Elevation, Azimuth);
}

void ARathayugaShotDirector::RequestShot()
{
	const FRathayugaShotView& View = Views[ViewIndex];
	CurrentFile = FPaths::Combine(OutDir, FString::Printf(TEXT("%02d_%s.png"), ViewIndex + 1, *View.Name));
	IFileManager::Get().Delete(*CurrentFile, false, true, true);
	LastFileSize = -1;
	FileSeenFrames = 0;
	// The game viewport saves the next drawn frame as a PNG (no UI), see UGameViewportClient::ProcessScreenShots.
	FScreenshotRequest::RequestScreenshot(CurrentFile, false, false);
	UE_LOG(LogRathayuga, Display, TEXT("Shots: screenshot of %s requested: %s"), *View.Name, *CurrentFile);
}

void ARathayugaShotDirector::FinishView(bool bOk, const FString& Message)
{
	const double Now = FPlatformTime::Seconds();
	if (CurrentView.IsValid())
	{
		CurrentView->SetBoolField(TEXT("ok"), bOk);
		CurrentView->SetStringField(TEXT("file"), bOk ? FPaths::GetCleanFilename(CurrentFile) : FString());
		CurrentView->SetStringField(TEXT("message"), Message);
		CurrentView->SetNumberField(TEXT("frames_waited"), FramesPerView);
		CurrentView->SetNumberField(TEXT("seconds"), Now - PhaseStartWall);
		CurrentView->SetNumberField(TEXT("avg_frame_ms"), ViewFrameCount > 0 ? ViewFrameMsSum / ViewFrameCount : 0.0);
		CurrentView->SetNumberField(TEXT("bytes"), static_cast<double>(FMath::Max<int64>(0, LastFileSize)));
		ViewReports.Add(MakeShared<FJsonValueObject>(CurrentView));
		CurrentView.Reset();
	}
	UE_LOG(LogRathayuga, Display, TEXT("Shots: view %d/%d %s: %s"), ViewIndex + 1, Views.Num(), bOk ? TEXT("saved") : TEXT("FAILED"), *Message);
	++ViewIndex;
	WriteReport(false, FString::Printf(TEXT("%d of %d views done"), ViewIndex, Views.Num()));
	if (ViewIndex >= Views.Num())
	{
		Finish(TEXT("all views done"));
	}
	else
	{
		Phase = EPhase::Place;
	}
}

void ARathayugaShotDirector::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	const double Now = FPlatformTime::Seconds();
	const double Ms = (Now - LastWall) * 1000.0;
	LastWall = Now;
	++TotalFrames;
	if (TotalFrames > 1)
	{
		FrameMs.Add(Ms);
	}
	if (Phase == EPhase::Done)
	{
		return;
	}
	if (Now - StartWall > MaxSeconds)
	{
		Finish(FString::Printf(TEXT("time limit of %.0f min reached"), MaxSeconds / 60.0));
		return;
	}

	switch (Phase)
	{
	case EPhase::Settle:
	{
		++SettleFrames;
		FString State;
		StableFrames = IsWorldReady(State) ? StableFrames + 1 : 0;
		if (State != SettleState)
		{
			UE_LOG(LogRathayuga, Display, TEXT("Shots: waiting for the world (frame %d, %.0f s): %s"), SettleFrames, Now - StartWall, *State);
			SettleState = State;
		}
		const bool bTimedOut = Now - StartWall > SettleSeconds;
		if (StableFrames >= RathayugaShotsLocal::StableFramesNeeded || bTimedOut)
		{
			bSettleTimedOut = StableFrames < RathayugaShotsLocal::StableFramesNeeded;
			SettledAfterS = Now - StartWall;
			if (GEngine != nullptr)
			{
				GEngine->Exec(GetWorld(), TEXT("DisableAllScreenMessages"));
			}
			UE_LOG(LogRathayuga, Display, TEXT("Shots: world %s after %.0f s, %d frames; warm-up of %d frames"),
				bSettleTimedOut ? TEXT("NOT settled (time out), going on anyway") : TEXT("settled"), SettledAfterS, SettleFrames, WarmupFrames);
			Phase = EPhase::Warmup;
			PhaseFrames = 0;
			PhaseStartWall = Now;
		}
		break;
	}
	case EPhase::Warmup:
		if (++PhaseFrames >= WarmupFrames)
		{
			UE_LOG(LogRathayuga, Display, TEXT("Shots: warm-up done in %.0f s"), Now - PhaseStartWall);
			Phase = EPhase::Place;
		}
		break;
	case EPhase::Place:
		if (!Views.IsValidIndex(ViewIndex))
		{
			Finish(TEXT("no views"));
			break;
		}
		PlaceView(Views[ViewIndex]);
		Phase = EPhase::Wait;
		PhaseFrames = 0;
		PhaseStartWall = Now;
		ViewFrameMsSum = 0.0;
		ViewFrameCount = 0;
		break;
	case EPhase::Wait:
		++PhaseFrames;
		ViewFrameMsSum += Ms;
		++ViewFrameCount;
		if (PhaseFrames == FramesPerView / 2)
		{
			// Texture mips for the new view (the streamer has seen it for a few frames now).
			IStreamingManager::Get().UpdateResourceStreaming(0.f, true);
			IStreamingManager::Get().BlockTillAllRequestsFinished(10.f);
		}
		if (PhaseFrames >= FramesPerView)
		{
			RequestShot();
			Phase = EPhase::Capture;
			PhaseFrames = 0;
		}
		break;
	case EPhase::Capture:
	{
		++PhaseFrames;
		const int64 Size = IFileManager::Get().FileSize(*CurrentFile);
		if (Size > 0 && Size == LastFileSize)
		{
			++FileSeenFrames;
		}
		else
		{
			FileSeenFrames = 0;
		}
		LastFileSize = Size;
		if (FileSeenFrames >= 2)
		{
			FinishView(true, FString::Printf(TEXT("saved after %d frames"), PhaseFrames));
		}
		else if (PhaseFrames >= CaptureTimeoutFrames)
		{
			FScreenshotRequest::Reset();
			FinishView(false, FString::Printf(TEXT("no picture file after %d frames"), PhaseFrames));
		}
		break;
	}
	default:
		break;
	}
}

TSharedRef<FJsonObject> ARathayugaShotDirector::RenderSettings() const
{
	using namespace RathayugaShotsLocal;
	const TSharedRef<FJsonObject> Settings = MakeShared<FJsonObject>();
	Settings->SetStringField(TEXT("rhi"), FApp::GetGraphicsRHI());
	Settings->SetStringField(TEXT("adapter"), GRHIAdapterName);
	Settings->SetStringField(TEXT("feature_level"), FeatureLevelName());
	FIntPoint Size(0, 0);
	if (GEngine != nullptr && GEngine->GameViewport != nullptr && GEngine->GameViewport->Viewport != nullptr)
	{
		Size = GEngine->GameViewport->Viewport->GetSizeXY();
	}
	Settings->SetNumberField(TEXT("width"), Size.X);
	Settings->SetNumberField(TEXT("height"), Size.Y);
	const TSharedRef<FJsonObject> Vars = MakeShared<FJsonObject>();
	for (const TCHAR* Name : SettingCVars)
	{
		const IConsoleVariable* Var = IConsoleManager::Get().FindConsoleVariable(Name);
		Vars->SetStringField(Name, Var != nullptr ? Var->GetString() : FString(TEXT("(not in this build)")));
	}
	Settings->SetObjectField(TEXT("cvars"), Vars);
	// What the console variables ask for; the renderer can still drop a feature the device cannot do (see the log).
	Settings->SetBoolField(TEXT("lumen_gi_by_cvars"), CVarInt(TEXT("r.DynamicGlobalIlluminationMethod"), 0) == 1 && CVarInt(TEXT("r.Lumen.DiffuseIndirect.Allow"), 1) != 0);
	Settings->SetBoolField(TEXT("lumen_reflections_by_cvars"), CVarInt(TEXT("r.ReflectionMethod"), 0) == 1 && CVarInt(TEXT("r.Lumen.Reflections.Allow"), 1) != 0);
	Settings->SetBoolField(TEXT("nanite_by_cvars"), CVarInt(TEXT("r.Nanite"), 0) != 0);
	Settings->SetBoolField(TEXT("virtual_shadows_by_cvars"), CVarInt(TEXT("r.Shadow.Virtual.Enable"), 0) != 0);
	Settings->SetStringField(TEXT("command_line"), FCommandLine::Get());
	return Settings;
}

void ARathayugaShotDirector::WriteReport(bool bFinal, const FString& Reason) const
{
	const double Now = FPlatformTime::Seconds();
	const TSharedRef<FJsonObject> Report = MakeShared<FJsonObject>();
	int32 Saved = 0;
	for (const TSharedPtr<FJsonValue>& Value : ViewReports)
	{
		if (!Value.IsValid() || Value->Type != EJson::Object)
		{
			continue;
		}
		const TSharedPtr<FJsonObject> Obj = Value->AsObject();
		bool bOk = false;
		if (Obj.IsValid() && Obj->TryGetBoolField(TEXT("ok"), bOk) && bOk)
		{
			++Saved;
		}
	}
	Report->SetStringField(TEXT("label"), Label);
	Report->SetBoolField(TEXT("finished"), bFinal);
	Report->SetStringField(TEXT("reason"), Reason);
	Report->SetBoolField(TEXT("ok"), bFinal && Saved == Views.Num() && Views.Num() > 0);
	Report->SetNumberField(TEXT("views_planned"), Views.Num());
	Report->SetNumberField(TEXT("views_saved"), Saved);
	Report->SetArrayField(TEXT("views"), ViewReports);

	const TSharedRef<FJsonObject> Settle = MakeShared<FJsonObject>();
	Settle->SetBoolField(TEXT("done"), Phase != EPhase::Settle);
	Settle->SetBoolField(TEXT("timed_out"), bSettleTimedOut);
	Settle->SetNumberField(TEXT("seconds"), Phase != EPhase::Settle ? SettledAfterS : Now - StartWall);
	Settle->SetNumberField(TEXT("frames"), SettleFrames);
	Settle->SetStringField(TEXT("state"), SettleState);
	Report->SetObjectField(TEXT("settle"), Settle);
	Report->SetNumberField(TEXT("warmup_frames"), WarmupFrames);
	Report->SetNumberField(TEXT("frames_per_view"), FramesPerView);
	Report->SetNumberField(TEXT("total_seconds"), Now - StartWall);
	Report->SetNumberField(TEXT("total_frames"), TotalFrames);

	const TSharedRef<FJsonObject> Times = MakeShared<FJsonObject>();
	if (FrameMs.Num() > 0)
	{
		TArray<double> Sorted = FrameMs;
		Sorted.Sort();
		double Sum = 0.0;
		for (const double V : Sorted)
		{
			Sum += V;
		}
		Times->SetNumberField(TEXT("avg"), Sum / Sorted.Num());
		Times->SetNumberField(TEXT("median"), Sorted[Sorted.Num() / 2]);
		Times->SetNumberField(TEXT("min"), Sorted[0]);
		Times->SetNumberField(TEXT("max"), Sorted.Last());
		Times->SetNumberField(TEXT("frames"), Sorted.Num());
	}
	Report->SetObjectField(TEXT("frame_ms"), Times);
	Report->SetObjectField(TEXT("render"), RenderSettings());

	FString Text;
	const TSharedRef<TJsonWriter<>> Writer = TJsonWriterFactory<>::Create(&Text);
	FJsonSerializer::Serialize(Report, Writer);
	FFileHelper::SaveStringToFile(Text, *FPaths::Combine(OutDir, TEXT("report.json")));
}

void ARathayugaShotDirector::Finish(const FString& Reason)
{
	if (Phase == EPhase::Done)
	{
		return;
	}
	if (CurrentView.IsValid())
	{
		// The view in progress when the time ran out.
		CurrentView->SetBoolField(TEXT("ok"), false);
		CurrentView->SetStringField(TEXT("file"), FString());
		CurrentView->SetStringField(TEXT("message"), FString::Printf(TEXT("stopped: %s"), *Reason));
		ViewReports.Add(MakeShared<FJsonValueObject>(CurrentView));
		CurrentView.Reset();
	}
	Phase = EPhase::Done;
	WriteReport(true, Reason);
	UE_LOG(LogRathayuga, Display, TEXT("Shots finished (%s): report %s"), *Reason, *FPaths::Combine(OutDir, TEXT("report.json")));
	FPlatformMisc::RequestExit(false);
}

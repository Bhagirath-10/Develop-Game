// Screenshot mode for CI (docs/design/17-unreal-engine.md, "Pictures"): real rendered pictures of the packaged game.
//
//   Rathayuga.sh -RathayugaShots=<dir> [-RathayugaShotsWarmup=<frames>] [-RathayugaShotsFrames=<frames per view>]
//                [-RathayugaShotsSettleSeconds=<s>] [-RathayugaShotsMaxMinutes=<min>] [-RathayugaShotsLabel=<text>]
//
// The game mode spawns one ARathayugaShotDirector when -RathayugaShots is on the command line (without it nothing
// changes). The director
//   1. waits until the hero stands on the ground, the tile streamer has nothing pending, every tile actor is built and
//      no package is loading, for a few frames in a row (or until SettleSeconds have passed: the report says so);
//   2. lets a fixed number of rendered frames pass (warm-up: pipeline compiles, Lumen surface cache, TSR history and
//      auto exposure; software Vulkan is very slow, so the counts are in frames, not seconds);
//   3. for each view of DefaultViews(): places the camera (the hero's own follow camera, or a free camera at world km
//      and metres above the ground there), sets the sun, waits FramesPerView frames, asks for a screenshot
//      (FScreenshotRequest, PNG <dir>/NN_<view>.png, without UI) and waits until the file is on disk;
//   4. writes <dir>/report.json (views, files, camera, sun, frame times, RHI, adapter, feature level, the console
//      variables that decide the look: sg.*, Lumen, Nanite, virtual shadows, AA, screen percentage) after every view,
//      so a run stopped from outside still leaves a report, and quits.
#pragma once

#include "CoreMinimal.h"
#include "Dom/JsonObject.h"
#include "Dom/JsonValue.h"
#include "GameFramework/Actor.h"
#include "RathayugaShots.generated.h"

class ACameraActor;
class ARathayugaEnvironment;

/** One picture: where the camera stands and where it looks (world km; metres above the ground found there). */
struct RATHAYUGA_API FRathayugaShotView
{
	FString Name;
	FString Note;
	/** True: the hero's own third-person camera, turned to look at the target; the camera fields are not used. */
	bool bFollowHero = false;
	double CamXKm = 0.0;
	double CamYKm = 0.0;
	float CamUpM = 2.f;
	double LookXKm = 0.0;
	double LookYKm = 0.0;
	float LookUpM = 2.f;
	/** Horizontal field of view of the free camera (degrees). */
	float FovDeg = 75.f;
	/** Follow camera: pitch of the control rotation (negative = looking down). */
	float FollowPitchDeg = -10.f;
	/** Sun for this picture; a negative elevation keeps the environment's own sun (the normal game's). */
	float SunElevationDeg = -1.f;
	float SunAzimuthDeg = 0.f;
};

UCLASS(NotPlaceable, Transient)
class RATHAYUGA_API ARathayugaShotDirector : public AActor
{
	GENERATED_BODY()

public:
	ARathayugaShotDirector();

	/** True when the command line has -RathayugaShots=<dir>. */
	static bool IsRequested();

	/** The fixed pictures: follow camera at the school of arms, 3/4 view over the school, the main street, the town
	 *  from above, the school again at evening light. */
	static TArray<FRathayugaShotView> DefaultViews();

	virtual void Tick(float DeltaSeconds) override;

protected:
	virtual void BeginPlay() override;

private:
	enum class EPhase : uint8
	{
		Settle,
		Warmup,
		Place,
		Wait,
		Capture,
		Done
	};

	UPROPERTY(Transient)
	TObjectPtr<ACameraActor> ShotCamera;

	TArray<FRathayugaShotView> Views;
	TArray<TSharedPtr<FJsonValue>> ViewReports;
	TArray<double> FrameMs;
	FString OutDir;
	FString Label;
	FString SettleState;
	FString CurrentFile;
	EPhase Phase = EPhase::Settle;
	int32 ViewIndex = 0;
	int32 WarmupFrames = 40;
	int32 FramesPerView = 24;
	int32 CaptureTimeoutFrames = 240;
	int32 PhaseFrames = 0;
	int32 StableFrames = 0;
	int32 TotalFrames = 0;
	int32 SettleFrames = 0;
	int32 FileSeenFrames = 0;
	int64 LastFileSize = -1;
	double SettleSeconds = 900.0;
	double MaxSeconds = 2700.0;
	double StartWall = 0.0;
	double LastWall = 0.0;
	double PhaseStartWall = 0.0;
	double SettledAfterS = 0.0;
	double ViewFrameMsSum = 0.0;
	int32 ViewFrameCount = 0;
	bool bSettleTimedOut = false;
	float DefaultSunElevationDeg = 48.f;
	float DefaultSunAzimuthDeg = 120.f;
	TSharedPtr<FJsonObject> CurrentView;

	bool IsWorldReady(FString& OutState) const;
	ARathayugaEnvironment* FindEnvironment() const;
	/** Height of the ground (tile terrain only, not roofs or trees) at a point, Unreal cm; bFound false off the tiles. */
	double GroundZCm(const FVector& AtUE, bool& bFound) const;
	FVector WorldPointUE(double XKm, double YKm, float UpM, bool& bGround) const;
	void PlaceView(const FRathayugaShotView& View);
	void RequestShot();
	void FinishView(bool bOk, const FString& Message);
	void WriteReport(bool bFinal, const FString& Reason) const;
	TSharedRef<FJsonObject> RenderSettings() const;
	void Finish(const FString& Reason);
};

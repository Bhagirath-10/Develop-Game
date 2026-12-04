// Sun, sky and haze: see RathayugaEnvironment.h.
#include "RathayugaEnvironment.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/SceneComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"

ARathayugaEnvironment::ARathayugaEnvironment()
{
	PrimaryActorTick.bCanEverTick = false;

	EnvRoot = CreateDefaultSubobject<USceneComponent>(TEXT("EnvironmentRoot"));
	RootComponent = EnvRoot;

	Sun = CreateDefaultSubobject<UDirectionalLightComponent>(TEXT("Sun"));
	Sun->SetupAttachment(EnvRoot);
	Sun->SetMobility(EComponentMobility::Movable);
	Sun->SetIntensity(10.f); // lux: bright Indian daylight with auto exposure
	Sun->SetAtmosphereSunLight(true);
	Sun->DynamicShadowDistanceMovableLight = 20000.f;
	Sun->SetDynamicShadowCascades(3);

	Atmosphere = CreateDefaultSubobject<USkyAtmosphereComponent>(TEXT("SkyAtmosphere"));
	Atmosphere->SetupAttachment(EnvRoot);

	SkyLight = CreateDefaultSubobject<USkyLightComponent>(TEXT("SkyLight"));
	SkyLight->SetupAttachment(EnvRoot);
	SkyLight->SetMobility(EComponentMobility::Movable);
	SkyLight->bRealTimeCapture = true;

	Haze = CreateDefaultSubobject<UExponentialHeightFogComponent>(TEXT("HeightFog"));
	Haze->SetupAttachment(EnvRoot);
	Haze->SetFogDensity(0.004f);
	Haze->SetFogHeightFalloff(0.08f);
}

void ARathayugaEnvironment::OnConstruction(const FTransform& Transform)
{
	Super::OnConstruction(Transform);
	SetSun(SunElevationDeg, SunAzimuthDeg);
}

void ARathayugaEnvironment::SetSun(float ElevationDeg, float AzimuthDeg)
{
	SunElevationDeg = ElevationDeg;
	SunAzimuthDeg = AzimuthDeg;
	// A directional light shines along its X axis: pitch down by the elevation; yaw 0 shines towards +X (from the west),
	// so the light coming FROM azimuth A (0 = east, 90 = south = +Y) points towards A + 180.
	if (Sun != nullptr)
	{
		Sun->SetWorldRotation(FRotator(-static_cast<double>(ElevationDeg), static_cast<double>(AzimuthDeg) + 180.0, 0.0));
	}
}

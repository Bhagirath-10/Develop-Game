// Sun, sky, sky light and haze of the open world (doc 17, "Rendering"). One per level; the game mode spawns it when
// the map has none. Everything is dynamic (no baked light): Lumen lights the world on PC, the mobile renderer on phones.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "RathayugaEnvironment.generated.h"

class UDirectionalLightComponent;
class USkyAtmosphereComponent;
class USkyLightComponent;
class UExponentialHeightFogComponent;
class USceneComponent;

UCLASS()
class RATHAYUGA_API ARathayugaEnvironment : public AActor
{
	GENERATED_BODY()

public:
	ARathayugaEnvironment();

	/** Sun height above the horizon and direction it shines from (degrees; 0 = from the east, 90 = from the south). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Environment")
	float SunElevationDeg = 48.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Environment")
	float SunAzimuthDeg = 120.f;

	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Environment")
	void SetSun(float ElevationDeg, float AzimuthDeg);

	virtual void OnConstruction(const FTransform& Transform) override;

private:
	UPROPERTY(VisibleAnywhere, Category = "Rathayuga|Environment")
	TObjectPtr<USceneComponent> EnvRoot;

	UPROPERTY(VisibleAnywhere, Category = "Rathayuga|Environment")
	TObjectPtr<UDirectionalLightComponent> Sun;

	UPROPERTY(VisibleAnywhere, Category = "Rathayuga|Environment")
	TObjectPtr<USkyAtmosphereComponent> Atmosphere;

	UPROPERTY(VisibleAnywhere, Category = "Rathayuga|Environment")
	TObjectPtr<USkyLightComponent> SkyLight;

	UPROPERTY(VisibleAnywhere, Category = "Rathayuga|Environment")
	TObjectPtr<UExponentialHeightFogComponent> Haze;
};

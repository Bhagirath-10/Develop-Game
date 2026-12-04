// RATHAYUGA game target (packaged builds: Win64, Linux, Android).
using UnrealBuildTool;
using System.Collections.Generic;

public class RathayugaTarget : TargetRules
{
	public RathayugaTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.V5;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_5;
		ExtraModuleNames.Add("Rathayuga");
	}
}

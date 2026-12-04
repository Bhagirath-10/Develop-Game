// RATHAYUGA editor target (the editor, the Python asset import and the automation tests).
using UnrealBuildTool;
using System.Collections.Generic;

public class RathayugaEditorTarget : TargetRules
{
	public RathayugaEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.V5;
		IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_5;
		ExtraModuleNames.Add("Rathayuga");
	}
}

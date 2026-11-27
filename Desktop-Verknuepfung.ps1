# Legt eine Verknüpfung "Planner" auf dem Desktop an.
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ws  = New-Object -ComObject WScript.Shell
$lnk = $ws.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Planner.lnk'))
$lnk.TargetPath       = Join-Path $env:WINDIR 'System32\wscript.exe'
$lnk.Arguments        = "`"$dir\Planner.vbs`""
$lnk.WorkingDirectory = $dir
$lnk.IconLocation     = Join-Path $env:WINDIR 'System32\imageres.dll,-1023'
$lnk.Save()
Write-Host "Verknüpfung erstellt."

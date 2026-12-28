; Before installing, electron-builder asks PowerShell whether the application is running.
; Wine has only a stand-in for PowerShell, which always says yes, so there the processes are listed directly.
!include "getProcessInfo.nsh"
!include "nsProcess.nsh"
Var pid

!macro customCheckAppRunning
  System::Call 'kernel32::GetModuleHandle(t "ntdll.dll") p .r0'
  System::Call 'kernel32::GetProcAddress(p r0, m "wine_get_version") p .r1'
  ${if} $1 P<> 0
    findInWine:
    ${nsProcess::FindProcess} "${APP_EXECUTABLE_FILENAME}" $R0
    ${if} $R0 == 0
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(appCannotBeClosed)" /SD IDCANCEL IDRETRY findInWine
      Quit
    ${endIf}
  ${else}
    !insertmacro IS_POWERSHELL_AVAILABLE
    !insertmacro _CHECK_APP_RUNNING
  ${endIf}
!macroend

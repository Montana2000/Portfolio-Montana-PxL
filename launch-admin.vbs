Option Explicit
Dim shell, fso, repoDir, i, isReady

Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
repoDir = fso.GetParentFolderName(WScript.ScriptFullName)

Function CheckServer()
    On Error Resume Next
    Dim req
    Set req = CreateObject("MSXML2.ServerXMLHTTP.6.0")
    req.setTimeouts 400, 400, 400, 400
    req.Open "GET", "http://127.0.0.1:3000/api/admin/status", False
    req.Send
    CheckServer = (Err.Number = 0 And req.Status = 200)
    On Error GoTo 0
End Function

isReady = CheckServer()

If Not isReady Then
    shell.CurrentDirectory = repoDir
    shell.Run "cmd.exe /c npm run dev", 0, False
    For i = 1 To 25
        WScript.Sleep 250
        If CheckServer() Then
            isReady = True
            Exit For
        End If
    Next
End If

shell.Run "http://localhost:3000/admin", 1, False

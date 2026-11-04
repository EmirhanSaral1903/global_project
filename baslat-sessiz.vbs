' Pencere acmadan sunucuyu baslatir ve tarayiciyi acar.
' Durdurmak icin: Gorev Yoneticisi > python.exe
Set sh = CreateObject("WScript.Shell")
base = Left(WScript.ScriptFullName, InStrRev(WScript.ScriptFullName, "\"))
sh.CurrentDirectory = base & "backend"
sh.Run "py -m uvicorn main:app --host 127.0.0.1 --port 8000", 0, False
WScript.Sleep 2500
sh.Run "http://localhost:8000"

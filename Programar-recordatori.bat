@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo  Programant que la pagina del lloguer s'obri sola a les 9:00
echo  el dia 29 de cada mes (i el 28 al febrer)...
echo.
schtasks /Create /F /TN "Lloguer WhatsApp (dia 29)" /SC MONTHLY /D 29 /M JAN,MAR,APR,MAY,JUN,JUL,AUG,SEP,OCT,NOV,DEC /ST 09:00 /TR "\"%~dp0Arrencar.bat\""
schtasks /Create /F /TN "Lloguer WhatsApp (28 febrer)" /SC MONTHLY /D 28 /M FEB /ST 09:00 /TR "\"%~dp0Arrencar.bat\""
echo.
echo  Fet. Per treure-ho: Programador de tasques de Windows, tasques "Lloguer WhatsApp".
pause

@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title MafazaBelajar - Update ke GitHub
where git >nul 2>&1 || goto :nogit
if not exist "package.json" goto :salahfolder
if not exist ".gitignore" goto :salahfolder

if not exist ".git" git init -q || goto :gagal
rem Bersihkan sisa rebase atau merge yang macet, file di folder tidak diubah
if exist ".git\rebase-merge" git rebase --quit >nul 2>&1
if exist ".git\rebase-merge" rmdir /s /q ".git\rebase-merge"
if exist ".git\rebase-apply" rmdir /s /q ".git\rebase-apply"
if exist ".git\MERGE_HEAD" del /q ".git\MERGE_HEAD"

git remote get-url origin >nul 2>&1 && goto :adaremote
set "URL=https://github.com/Mafaza-AI/MafazaBelajar.git"
set /p "URL=URL repository [Enter = Mafaza-AI/MafazaBelajar]: "
git remote add origin "%URL%" || goto :gagal
:adaremote

git config user.name >nul 2>&1 || git config user.name "Mafaza-AI"
git config user.email >nul 2>&1 || git config user.email "Mafaza-AI@users.noreply.github.com"

echo Mengambil data terbaru dari GitHub...
git fetch origin main || goto :gagal
git symbolic-ref HEAD refs/heads/main || goto :gagal
git reset -q --mixed origin/main || goto :gagal
git add -A || goto :gagal

git grep --cached -q -e "^<<<<<<< " -- . ":(exclude)*.bat" && goto :konflik
git diff --cached --quiet && goto :samasaja

echo.
echo Perubahan yang akan dikirim. A = baru, M = diubah, D = dihapus
git status --short
echo.
echo Isi folder ini akan menjadi versi terbaru di GitHub.
set "LANJUT="
set /p "LANJUT=Lanjutkan? ketik y lalu Enter: "
if /i not "%LANJUT%"=="y" goto :akhir
git commit -q -m "Update MafazaBelajar" || goto :gagal
git push -u origin main || goto :gagal
echo.
echo BERHASIL di-update. Tunggu 2 sampai 5 menit, lalu tekan Ctrl+F5 di situs.
goto :akhir

:samasaja
echo Tidak ada perubahan. Isi folder sama dengan yang ada di GitHub.
goto :akhir
:konflik
echo.
echo DIBATALKAN. Ada file rusak sisa konflik di folder ini.
echo Ekstrak ulang ZIP terbaru ke folder BARU, lalu jalankan update.bat dari sana.
goto :akhir
:nogit
echo Git belum terpasang. Unduh di https://git-scm.com/download/win
goto :akhir
:salahfolder
echo Jalankan file ini di dalam folder github-deploy, jangan dipindahkan.
goto :akhir
:gagal
echo.
echo GAGAL. Foto pesan error di atas lalu kirimkan.
:akhir
echo.
pause

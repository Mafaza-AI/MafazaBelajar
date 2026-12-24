@echo off
setlocal EnableExtensions
cd /d "%~dp0"
where git >nul 2>&1 || goto :nogit
if not exist "package.json" goto :salahfolder
if not exist ".gitignore" goto :salahfolder
title MafazaBelajar - Update ke GitHub
if exist ".git" goto :siap
echo Folder ini belum terhubung ke GitHub.
echo Contoh URL: https://github.com/namaakun/MafazaBelajar.git
:tanyaurl
set "URL="
set /p "URL=Tempel URL repository yang sudah ada: "
if not defined URL goto :urlsalah
if /i "%URL:~0,19%"=="https://github.com/" goto :urlbenar
if /i "%URL:~0,15%"=="git@github.com:" goto :urlbenar
:urlsalah
echo URL belum lengkap. Salin seluruh alamat repository dari GitHub, bukan hanya namanya.
goto :tanyaurl
:urlbenar
git init || goto :gagal
git remote add origin "%URL%" || goto :gagal
git fetch origin main || goto :gagal
git reset --mixed origin/main || goto :gagal
git branch -M main || goto :gagal
:siap
git config user.name >nul 2>&1 && goto :adanama
set "NAMA="
set /p "NAMA=Nama Anda untuk Git: "
git config user.name "%NAMA%" || goto :gagal
:adanama
git config user.email >nul 2>&1 && goto :adaemail
set "EMAIL="
set /p "EMAIL=Email GitHub Anda: "
git config user.email "%EMAIL%" || goto :gagal
:adaemail
git add -A || goto :gagal
git diff --cached --quiet && goto :kirim
echo.
echo Perubahan yang akan dikirim. A = baru, M = diubah, D = dihapus
git status --short
echo.
set "LANJUT="
set /p "LANJUT=Lanjutkan? ketik y lalu Enter: "
if /i not "%LANJUT%"=="y" goto :akhir
set "PESAN=Update MafazaBelajar"
set /p "PESAN=Catatan update [Enter = default]: "
git commit -m "%PESAN%" || goto :gagal
:kirim
git pull --rebase origin main || goto :gagal
git push -u origin main || goto :gagal
echo.
echo BERHASIL di-update.
goto :akhir

:nogit
echo Git belum terpasang. Unduh di https://git-scm.com/download/win
goto :akhir
:salahfolder
echo Jalankan file ini di dalam folder github-deploy, jangan dipindahkan.
goto :akhir
:gagal
echo.
echo GAGAL. Baca pesan error di atas, lalu coba lagi.
:akhir
echo.
pause

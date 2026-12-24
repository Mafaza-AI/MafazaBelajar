@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title MafazaBelajar - Hosting Baru ke GitHub
where git >nul 2>&1 || goto :nogit
if not exist "package.json" goto :salahfolder
if not exist ".gitignore" goto :salahfolder
if not exist ".github\workflows\pages.yml" goto :salahfolder

echo [1/5] Memeriksa GitHub CLI...
where gh >nul 2>&1 && goto :adagh
set "PATH=%PATH%;%ProgramFiles%\GitHub CLI"
where gh >nul 2>&1 && goto :adagh
echo Memasang GitHub CLI, tunggu sebentar. Setujui jika Windows bertanya.
winget install --id GitHub.cli -e --source winget
where gh >nul 2>&1 && goto :adagh
goto :nogh
:adagh

echo.
echo [2/5] Login GitHub...
gh auth status -h github.com >nul 2>&1 && goto :sudahlogin
echo Salin kode 8 karakter yang muncul, tekan Enter, lalu tempel di browser.
gh auth login -h github.com -p https -w -s workflow || goto :gagal
goto :siapkan
:sudahlogin
gh auth refresh -h github.com -s workflow || goto :gagal
:siapkan
gh auth setup-git -h github.com || goto :gagal
set "AKUN="
for /f "delims=" %%A in ('gh api user --jq .login') do set "AKUN=%%A"
echo Anda login sebagai: %AKUN%

echo.
set "OWNER=Mafaza-AI"
set /p "OWNER=Nama akun atau organisasi GitHub [Enter = Mafaza-AI]: "
set "REPO=MafazaBelajar"
set /p "REPO=Nama repository [Enter = MafazaBelajar]: "

echo.
echo [3/5] Menyiapkan file...
if not exist ".git" git init || goto :gagal
git config user.name >nul 2>&1 || git config user.name "%AKUN%"
git config user.email >nul 2>&1 || git config user.email "%AKUN%@users.noreply.github.com"
git add -A || goto :gagal
git diff --cached --quiet && goto :sudahcommit
git commit -q -m "Upload pertama MafazaBelajar" || goto :gagal
:sudahcommit
git branch -M main || goto :gagal

echo.
echo [4/5] Membuat repository dan mengirim file...
gh repo view "%OWNER%/%REPO%" >nul 2>&1 && goto :repoada
echo Repository akan dibuat PUBLIK, jadi source code bisa dilihat siapa saja.
set "LANJUT="
set /p "LANJUT=Lanjutkan? ketik y lalu Enter: "
if /i not "%LANJUT%"=="y" goto :akhir
gh repo create "%OWNER%/%REPO%" --public || goto :gagalbuat
:repoada
git remote remove origin >nul 2>&1
git remote add origin "https://github.com/%OWNER%/%REPO%.git" || goto :gagal
git push -u origin main || goto :gagalkirim

echo.
echo [5/5] Mengaktifkan GitHub Pages...
gh api -X POST "repos/%OWNER%/%REPO%/pages" -f build_type=workflow >nul 2>&1 && goto :jalankan
gh api -X PUT "repos/%OWNER%/%REPO%/pages" -f build_type=workflow >nul 2>&1 || goto :pagesmanual
:jalankan
timeout /t 5 /nobreak >nul
gh workflow run pages.yml -R "%OWNER%/%REPO%" || goto :pagesmanual
echo.
echo BERHASIL dikirim. Tunggu 2 sampai 5 menit sampai proses publikasi selesai.
echo Cek prosesnya : https://github.com/%OWNER%/%REPO%/actions
echo Alamat aplikasi: https://%OWNER%.github.io/%REPO%/
goto :akhir

:pagesmanual
echo File sudah terkirim, tetapi Pages belum aktif otomatis.
echo Buka https://github.com/%OWNER%/%REPO%/settings/pages
echo Pilih Source: GitHub Actions, lalu jalankan workflow di tab Actions.
goto :akhir
:gagalbuat
echo.
echo Repository tidak bisa dibuat. Pastikan akun %AKUN% boleh membuat repository di %OWNER%.
echo Atau jalankan lagi dan isi nama akun dengan %AKUN%
goto :akhir
:gagalkirim
echo.
echo Gagal mengirim. Jika repository sudah berisi file, jalankan update.bat.
goto :akhir
:nogit
echo Git belum terpasang. Unduh di https://git-scm.com/download/win
goto :akhir
:nogh
echo GitHub CLI belum terdeteksi. Tutup jendela ini lalu jalankan lagi.
echo Jika tetap gagal, pasang manual dari https://cli.github.com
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

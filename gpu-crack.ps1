# GPU-s jelszótörés hashcattel (az RTX-en), a demóhoz.
#
# A hashcat maga NINCS a repóban (külön letöltöd a hashcat.net-ről a
# tools/hashcat-8.0.0 mappába). Ez a szkript csak kényelmi burkoló:
# fogja a jelszavad, kiszámolja az SHA-256 hashét, és ráereszti a hashcatet
# a GPU-n.
#
#   .\gpu-crack.ps1 "harta6326"                       # maszk: 5 kisbetű + 4 szám (alap)
#   .\gpu-crack.ps1 "jelszo" -Mask "?l?l?l?l?l?l?d?d" # saját maszk
#   .\gpu-crack.ps1 "jelszo" -Wordlist "wordlists\top10M.txt"   # szótáras GPU-futás
#
param(
  [Parameter(Mandatory = $true, Position = 0)][string]$Password,
  [string]$Mask = "?l?l?l?l?l?d?d?d?d",
  [string]$Wordlist
)

$hc = Join-Path $PSScriptRoot "tools\hashcat-8.0.0\hashcat.exe"
if (-not (Test-Path $hc)) {
  Write-Host "hashcat nincs a tools\hashcat-8.0.0 mappában."
  Write-Host "Töltsd le a https://hashcat.net/hashcat/ oldalról, és csomagold a tools\ mappába."
  exit 1
}

$hash = & node -e "console.log(require('crypto').createHash('sha256').update(process.argv[1]).digest('hex'))" $Password
Write-Host "Jelszó : $Password"
Write-Host "SHA-256: $hash"
Write-Host ("Mód    : " + ($(if ($Wordlist) { "szótár ($Wordlist)" } else { "maszk ($Mask)" })))
Write-Host "--- hashcat GPU ---`n"

# -O = optimalizált kernelek (gyorsabb; max ~31 karakteres jelszó, a demóhoz bőven elég).
Push-Location (Split-Path $hc)
try {
  if ($Wordlist) {
    & $hc -m 1400 -a 0 -O $hash (Join-Path $PSScriptRoot $Wordlist) --potfile-disable -w 3 --status --status-timer=10
  } else {
    & $hc -m 1400 -a 3 -O $hash $Mask --potfile-disable -w 3 --status --status-timer=10
  }
} finally {
  Pop-Location
}

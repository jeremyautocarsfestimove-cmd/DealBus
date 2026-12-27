#!/usr/bin/env python3
"""Réglages du projet Android généré par Capacitor (lancé par Codemagic après « cap sync android »).

1. Notifications : copie mobile/google-services.json dans android/app/ s'il est présent, active les
   identifiants d'installation Firebase (ce qu'attend l'appli), pose l'icône blanche et la couleur orange.
2. Numéro de version : versionCode = numéro du build Codemagic, versionName = version de mobile/package.json.
Sans google-services.json, l'appli se compile quand même, sans notifications.
"""
import json, os, re, shutil, sys

APP = "android/app"
MANIFEST = f"{APP}/src/main/AndroidManifest.xml"
RES = f"{APP}/src/main/res"

# ----- 1. Notifications -----
if os.path.exists("google-services.json"):
    shutil.copy("google-services.json", f"{APP}/google-services.json")
    print("google-services.json copié : notifications activées")
else:
    print("ATTENTION : mobile/google-services.json absent, l'appli sera compilée sans notifications")

os.makedirs(f"{RES}/drawable", exist_ok=True)
# Icône de notification : un autocar blanc sur fond transparent (Android n'affiche que la silhouette)
open(f"{RES}/drawable/ic_notification.xml", "w").write("""<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFFFFFF" android:pathData="M4,16c0,0.88 0.39,1.67 1,2.22V20c0,0.55 0.45,1 1,1h1c0.55,0 1,-0.45 1,-1v-1h8v1c0,0.55 0.45,1 1,1h1c0.55,0 1,-0.45 1,-1v-1.78c0.61,-0.55 1,-1.34 1,-2.22V6c0,-3.5 -3.58,-4 -8,-4s-8,0.5 -8,4v10zM7.5,17c-0.83,0 -1.5,-0.67 -1.5,-1.5S6.67,14 7.5,14s1.5,0.67 1.5,1.5S8.33,17 7.5,17zM16.5,17c-0.83,0 -1.5,-0.67 -1.5,-1.5s0.67,-1.5 1.5,-1.5 1.5,0.67 1.5,1.5 -0.67,1.5 -1.5,1.5zM18,11H6V6h12v5z" />
</vector>
""")
open(f"{RES}/values/dealbus.xml", "w").write("""<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="dealbus_orange">#FF8A00</color>
</resources>
""")

manifest = open(MANIFEST).read()
META = """
        <meta-data android:name="firebase_messaging_installation_id_enabled" android:value="true" />
        <meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_notification" />
        <meta-data android:name="com.google.firebase.messaging.default_notification_color" android:resource="@color/dealbus_orange" />
"""
if "firebase_messaging_installation_id_enabled" not in manifest:
    if "</application>" not in manifest:
        sys.exit("AndroidManifest.xml : balise </application> introuvable")
    manifest = manifest.replace("    </application>", META.rstrip("\n") + "\n    </application>", 1)
    open(MANIFEST, "w").write(manifest)
print("AndroidManifest.xml : identifiants d'installation, icône et couleur de notification posés")

# ----- 2. Numéro de version -----
code = os.environ.get("PROJECT_BUILD_NUMBER") or os.environ.get("BUILD_NUMBER") or "1"
nom = ".".join(json.load(open("package.json"))["version"].split(".")[:2])
gradle = open(f"{APP}/build.gradle").read()
gradle, n1 = re.subn(r"versionCode\s+\d+", f"versionCode {int(code)}", gradle, count=1)
gradle, n2 = re.subn(r'versionName\s+"[^"]*"', f'versionName "{nom}"', gradle, count=1)
if n1 != 1 or n2 != 1:
    sys.exit("build.gradle : versionCode ou versionName introuvable")
open(f"{APP}/build.gradle", "w").write(gradle)
print(f"Version {nom}, build {int(code)}")

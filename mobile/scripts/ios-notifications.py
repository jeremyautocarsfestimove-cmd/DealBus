#!/usr/bin/env python3
"""Branche les notifications (Firebase Cloud Messaging) dans le projet iOS généré par « cap add ios ».

À lancer depuis mobile/, après « npx cap sync ios ». Sans mobile/GoogleService-Info.plist, le script
ne touche à rien : l'appli se compile alors sans notifications, comme avant.
"""
import os, plistlib, shutil, sys

SOURCE = "GoogleService-Info.plist"
APP = "ios/App/App"
PROJET = "ios/App/App.xcodeproj/project.pbxproj"
# Identifiants fixes des entrées ajoutées au projet Xcode
REF_PLIST, BUILD_PLIST, REF_DROITS = "DB0000000000000000000001", "DB0000000000000000000002", "DB0000000000000000000003"

if not os.path.exists(SOURCE):
    print("Pas de GoogleService-Info.plist : notifications non branchées.")
    sys.exit(0)

def remplacer(texte, avant, apres, quoi):
    if avant not in texte:
        sys.exit(f"ERREUR notifications : repère introuvable ({quoi}). Le modèle Capacitor a changé.")
    return texte.replace(avant, apres, 1)

# 1. Fichier de configuration Firebase, contrôlé puis copié dans l'appli
with open(SOURCE, "rb") as f:
    conf = plistlib.load(f)
if conf.get("BUNDLE_ID") != "fr.dealbus.app":
    sys.exit(f"ERREUR notifications : GoogleService-Info.plist est celui de {conf.get('BUNDLE_ID')}, pas de fr.dealbus.app.")
shutil.copyfile(SOURCE, f"{APP}/{SOURCE}")

# 2. Droit « Push Notifications »
with open(f"{APP}/App.entitlements", "wb") as f:
    plistlib.dump({"aps-environment": "production"}, f)

# 3. Info.plist : enregistrement par identifiant d'installation Firebase (ce qu'attend l'appli)
with open(f"{APP}/Info.plist", "rb") as f:
    info = plistlib.load(f)
info["FirebaseMessagingInstallationIdEnabled"] = True
with open(f"{APP}/Info.plist", "wb") as f:
    plistlib.dump(info, f)

# 4. AppDelegate : transmettre au plugin le jeton de l'appareil et les notifications reçues
chemin = f"{APP}/AppDelegate.swift"
swift = open(chemin, encoding="utf-8").read()
if "FirebaseMessagingPlugin" not in swift:
    swift = remplacer(swift, "import Capacitor\n", "import Capacitor\nimport FirebaseMessagingPlugin\n", "import Capacitor")
    fin = swift.rstrip().rfind("}")
    if fin < 0:
        sys.exit("ERREUR notifications : fin de la classe AppDelegate introuvable.")
    swift = swift[:fin] + '''
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }

    func application(_ application: UIApplication, didReceiveRemoteNotification userInfo: [AnyHashable: Any], fetchCompletionHandler completionHandler: @escaping (UIBackgroundFetchResult) -> Void) {
        FirebaseMessagingPlugin.handleRemoteNotificationReceived(userInfo, completionHandler: completionHandler)
    }
}
'''
    open(chemin, "w", encoding="utf-8").write(swift)

# 5. Projet Xcode : le fichier Firebase dans les ressources, les droits dans la signature
p = open(PROJET, encoding="utf-8").read()
if REF_PLIST not in p:
    p = remplacer(p, "/* End PBXBuildFile section */",
        f"\t\t{BUILD_PLIST} /* {SOURCE} in Resources */ = {{isa = PBXBuildFile; fileRef = {REF_PLIST} /* {SOURCE} */; }};\n/* End PBXBuildFile section */", "PBXBuildFile")
    p = remplacer(p, "/* End PBXFileReference section */",
        f"\t\t{REF_PLIST} /* {SOURCE} */ = {{isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = \"{SOURCE}\"; sourceTree = \"<group>\"; }};\n"
        f"\t\t{REF_DROITS} /* App.entitlements */ = {{isa = PBXFileReference; lastKnownFileType = text.plist.entitlements; path = App.entitlements; sourceTree = \"<group>\"; }};\n/* End PBXFileReference section */", "PBXFileReference")
    groupe = "504EC3131FED79650016851F /* Info.plist */,\n"
    p = remplacer(p, groupe, groupe + f"\t\t\t\t{REF_PLIST} /* {SOURCE} */,\n\t\t\t\t{REF_DROITS} /* App.entitlements */,\n", "groupe App")
    ressource = "2FAD9763203C412B000D30F8 /* config.xml in Resources */,\n"
    p = remplacer(p, ressource, ressource + f"\t\t\t\t{BUILD_PLIST} /* {SOURCE} in Resources */,\n", "ressources")
    reglage = "INFOPLIST_FILE = App/Info.plist;"
    if p.count(reglage) < 2:
        sys.exit("ERREUR notifications : réglages de compilation introuvables.")
    p = p.replace(reglage, "CODE_SIGN_ENTITLEMENTS = App/App.entitlements;\n\t\t\t\t" + reglage)
    open(PROJET, "w", encoding="utf-8").write(p)

print("Notifications branchées : configuration Firebase, droit Push, AppDelegate, projet Xcode.")

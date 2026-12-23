// SPDX-FileCopyrightText: 2026 Cossale <hello@auna.li>
// SPDX-License-Identifier: AGPL-3.0-or-later

package app.kaoscord.patches.discord

import app.reseam.patch.patch

val changeAppName = patch(KaosCordPatchStrings.changeAppName) {
    description(KaosCordPatchStrings.changeAppNameDescription)
    compatibleWith(DISCORD)

    val appNameOption = stringOption(
        "appName",
        title = KaosCordPatchStrings.appNameTitle,
        description = KaosCordPatchStrings.appNameDescription,
        default = "Discord",
    )

    execute {
        val name = options[appNameOption]
        manifest.edit {
            findByTag("application").single()["android:label"] = name
            findByTag("activity").filter { it["android:label"] != null }.forEach { it["android:label"] = name }
        }
    }
}

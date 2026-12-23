// SPDX-FileCopyrightText: 2026 Cossale <hello@auna.li>
// SPDX-License-Identifier: AGPL-3.0-or-later

package app.kaoscord.patches.discord

import app.reseam.patch.PatchLogger
import app.reseam.patch.patch
import org.lsposed.patch.ApkPatcher
import org.lsposed.patch.KeystoreSpec
import org.lsposed.patch.PatchSpec
import org.lsposed.patch.util.Logger
import java.io.File
import java.security.KeyFactory
import java.security.KeyStore
import java.security.cert.CertificateFactory
import java.security.spec.PKCS8EncodedKeySpec

val kaoscord = patch(KaosCordPatchStrings.kaoscord) {
    description(KaosCordPatchStrings.kaoscordDescription)
    compatibleWith(DISCORD)

    val moduleOption = pathOption(
        "module",
        title = KaosCordPatchStrings.moduleTitle,
        description = KaosCordPatchStrings.moduleDescription,
        required = true,
    )

    afterWrite {
        val lspatchLog = LspatchLog(log)
        val outputDir = tempFile("lspatch").apply { mkdir() }
        val loaded =
            ApkPatcher(
                lspatchLog,
                PatchSpec.builder()
                    .apk(output.file)
                    .module(File(options[moduleOption].path))
                    .keystore(lspatchKeystore(tempFile("lspatch.keystore")))
                    .outputDir(outputDir)
                    .build(),
            )
                .patch()
                .single()
        check(lspatchLog.errors.isEmpty()) { "LSPatch: ${lspatchLog.errors.joinToString("; ")}" }
        output.replace(loaded)
    }
}

private fun lspatchKeystore(file: File): KeystoreSpec {
    val key =
        KeyFactory.getInstance("RSA")
            .generatePrivate(PKCS8EncodedKeySpec(resource("/lspatch/signing.pk8").readBytes()))
    val certificate =
        resource("/lspatch/signing.der").openStream().use {
            CertificateFactory.getInstance("X.509").generateCertificate(it)
        }
    KeyStore.getInstance(KeyStore.getDefaultType()).run {
        load(null, null)
        setKeyEntry(KEY_ALIAS, key, KEY_PASSWORD.toCharArray(), arrayOf(certificate))
        file.outputStream().use { store(it, KEY_PASSWORD.toCharArray()) }
    }
    return KeystoreSpec.of(file, KEY_PASSWORD, KEY_ALIAS, KEY_PASSWORD)
}

private const val KEY_ALIAS = "lspatch"
private const val KEY_PASSWORD = "lspatch"

private class LspatchLog(private val log: PatchLogger) : Logger() {
    val errors = mutableListOf<String>()

    override fun d(msg: String) = log.debug(msg)

    override fun i(msg: String) = log.info(msg)

    override fun e(msg: String) {
        errors += msg
        log.warn(msg)
    }
}

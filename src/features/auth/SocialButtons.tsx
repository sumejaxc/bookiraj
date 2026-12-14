import * as AppleAuthentication from 'expo-apple-authentication';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { signInWithApple, signInWithGoogle } from '../../api/auth';
import { colors, radius, space, type, themed, useScheme } from '../../lib/theme';

function GoogleIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

export function SocialButtons() {
  const { t } = useTranslation();
  const scheme = useScheme();
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(signIn: () => Promise<void>, message: string) {
    setFailed(null);
    setBusy(true);
    try {
      await signIn();
    } catch {
      setFailed(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={s.wrap}>
      <View style={s.divider}>
        <View style={s.line} />
        <Text style={type.muted}>{t('auth.or')}</Text>
        <View style={s.line} />
      </View>
      {Platform.OS === 'ios' ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle[scheme === 'dark' ? 'WHITE' : 'BLACK']}
          cornerRadius={26}
          style={s.apple}
          onPress={() => run(signInWithApple, t('auth.appleFailed'))}
        />
      ) : null}
      <Pressable accessibilityRole="button" style={s.google} disabled={busy} onPress={() => run(signInWithGoogle, t('auth.googleFailed'))}>
        <GoogleIcon />
        <Text style={type.strong}>{t('auth.google')}</Text>
      </Pressable>
      {failed ? <Text style={s.error}>{failed}</Text> : null}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  wrap: { gap: space.md },
  apple: { height: 52 },
  google: { height: 52, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md },
  error: { color: colors.danger },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xs },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
}));

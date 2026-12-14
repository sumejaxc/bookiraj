import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { createReview } from '../../api/booking';
import { Stars } from '../../components/Stars';
import { Button } from '../../components/ui';
import { rpcErrorKey } from '../../lib/errors';
import { colors, radius, space, type } from '../../lib/theme';

export function ReviewForm({ bookingId, onDone }: { bookingId: string; onDone: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return <Button label={t('reviews.write')} variant="soft" onPress={() => setOpen(true)} />;

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await createReview(bookingId, stars, comment);
      onDone();
    } catch (e) {
      setError(t(`errors.${rpcErrorKey(e)}`));
      setBusy(false);
    }
  }

  return (
    <View style={s.form}>
      <Stars value={stars} size={34} onChange={setStars} />
      <TextInput
        accessibilityLabel={t('reviews.comment')}
        placeholder={t('reviews.comment')}
        placeholderTextColor={colors.placeholder}
        value={comment}
        onChangeText={setComment}
        maxLength={1000}
        multiline
        style={s.input}
      />
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Button label={t('reviews.send')} disabled={busy || stars === 0} onPress={send} />
    </View>
  );
}

const s = StyleSheet.create({
  form: { gap: space.sm },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: space.md, minHeight: 80, textAlignVertical: 'top', ...type.body },
  error: { color: colors.danger },
});

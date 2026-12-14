import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { createReview } from '../../api/booking';
import { Stars } from '../../components/Stars';
import { Button } from '../../components/ui';
import { rpcErrorKey } from '../../lib/errors';
import { colors, radius, space, type, themed } from '../../lib/theme';

export function ReviewForm({ bookingId, staffName, onDone }: { bookingId: string; staffName: string; onDone: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [staffStars, setStaffStars] = useState(0);
  const [comment, setComment] = useState('');
  const [staffComment, setStaffComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return <Button label={t('reviews.write')} variant="soft" onPress={() => setOpen(true)} />;

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await createReview(bookingId, stars, comment, staffStars, staffComment);
      onDone();
    } catch (e) {
      setError(t(`errors.${rpcErrorKey(e)}`));
      setBusy(false);
    }
  }

  return (
    <View style={s.form}>
      {[
        { title: t('reviews.rateSalon'), value: stars, set: setStars, text: comment, setText: setComment, label: t('reviews.commentSalon') },
        { title: t('reviews.rateStaff', { name: staffName }), value: staffStars, set: setStaffStars, text: staffComment, setText: setStaffComment, label: t('reviews.commentStaff', { name: staffName }) },
      ].map((part) => (
        <View key={part.label} style={s.part}>
          <Text style={type.strong}>{part.title}</Text>
          <Stars value={part.value} size={34} onChange={part.set} />
          <TextInput
            accessibilityLabel={part.label}
            placeholder={part.label}
            placeholderTextColor={colors.placeholder}
            value={part.text}
            onChangeText={part.setText}
            maxLength={1000}
            multiline
            style={s.input}
          />
        </View>
      ))}
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Button label={t('reviews.send')} disabled={busy || stars === 0 || staffStars === 0} onPress={send} />
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  form: { gap: space.lg },
  part: { gap: space.sm },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: space.md, minHeight: 80, textAlignVertical: 'top', ...type.body },
  error: { color: colors.danger },
}));

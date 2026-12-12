import { Button } from './ui/button';

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Button
      title={label}
      variant={selected ? 'default' : 'outline'}
      size="sm"
      pressed={selected}
      onPress={onPress}
    />
  );
}

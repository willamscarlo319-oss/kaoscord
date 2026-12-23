import { getAssetIdByName } from '@kaoscord/assets'
import { Design } from '@kaoscord/discord/design'

const { Button } = Design

const RetryIcon = getAssetIdByName('RetryIcon', 'png')!

export default function RefreshButton({
    loading,
    onPress,
}: {
    loading: boolean
    onPress: () => void
}) {
    return (
        <Button
            size="sm"
            variant="secondary"
            icon={RetryIcon}
            text="Atualizar"
            loading={loading}
            disabled={loading}
            onPress={onPress}
        />
    )
}

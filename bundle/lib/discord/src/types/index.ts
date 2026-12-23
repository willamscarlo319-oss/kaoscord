import type { StackScreenProps } from '@react-navigation/stack'
import type { ReactNavigationParamList } from '@kaoscord/externals/react-navigation'
import type { AnyFunction, AnyObject } from '@kaoscord/utils/types'
import type {
    ComponentProps,
    ComponentType,
    FC,
    ForwardRefExoticComponent,
    MemoExoticComponent,
    ReactElement,
    ReactNode,
    RefAttributes,
    RefObject,
} from 'react'
import type {
    ColorValue,
    ImageProps,
    ImageSourcePropType,
    ImageStyle,
    LayoutRectangle,
    NativeScrollEvent,
    PressableProps,
    TextInputProps as RNTextInputProps,
    TextProps as RNTextProps,
    ScrollView,
    ScrollViewProps,
    StyleProp,
    TextStyle,
    View,
    ViewProps,
    ViewStyle,
} from 'react-native'
import type { NativeGesture } from 'react-native-gesture-handler'
import type { AnimatedRef, SharedValue } from 'react-native-reanimated'

export * from './api'
export * from './native'
export * from './polyfills'

export namespace DiscordModules {
    export namespace Flux {
        export interface DispatcherPayload {
            type: string
            [key: PropertyKey]: any
        }
        export type DispatcherDependency = any

        export interface StoreChangeCallbacks {
            add(cb: () => void): void
            addConditional(cb: () => boolean): void
            listeners: Set<() => void>
            remove(cb: () => void): void
            has(cb: () => void): boolean
            hasAny(): boolean
            invokeAll(): void
        }

        export type Store<T = object> = T & {
            addChangeListener(cb: () => void): void
            removeChangeListener(cb: () => void): void
            addReactChangeListener(cb: () => void): void
            removeReactChangeListener(cb: () => void): void
            addConditionalChangeListener(cb: () => boolean): void

            callback(cb: () => void): void
            throttledCallback(): unknown

            getName(): string

            __getLocalVars?(): object

            _changeCallbacks: StoreChangeCallbacks
            _isInitialized: boolean
            _version: number
            _reactChangeCallbacks: StoreChangeCallbacks
            _dispatchToken: string
        }

        export interface Dispatcher {
            _actionHandlers: unknown
            _interceptors?: ((
                payload: DispatcherPayload,
            ) => undefined | boolean)[]
            _currentDispatchActionType: undefined | string
            _processingWaitQueue: boolean
            _subscriptions: Record<
                string,
                Set<(payload: DispatcherPayload) => void>
            >
            _waitQueue: unknown[]
            addDependencies(
                node1: DispatcherDependency,
                node2: DispatcherDependency,
            ): void
            dispatch(payload: DispatcherPayload): Promise<void>
            flushWaitQueue(): void
            isDispatching(): boolean
            register(
                name: string,
                actionHandler: Record<string, (e: DispatcherPayload) => void>,
                storeDidChange: (e: DispatcherPayload) => boolean,
            ): string
            setInterceptor(
                interceptor?: (
                    payload: DispatcherPayload,
                ) => undefined | boolean,
            ): void
            subscribe(
                actionType: string,
                callback: (payload: DispatcherPayload) => void,
            ): void
            unsubscribe(
                actionType: string,
                callback: (payload: DispatcherPayload) => void,
            ): void
            wait(cb: () => void): void
        }
    }

    export namespace AppStartPerformance {
        export type MarkArgs = [emoji: string, log: string, delta?: number]
    }

    export interface AppStartPerformance {
        mark(...args: AppStartPerformance.MarkArgs): void
        markAndLog(logger: Logger, ...args: AppStartPerformance.MarkArgs): void
        [index: string]: unknown
    }

    export interface Constants {
        [K: string]: string | number | boolean | null | AnyFunction | Constants
    }

    export declare class Logger {
        constructor(tag: string)

        logDangerously(...args: unknown[]): void
        log(...args: unknown[]): void
        error(...args: unknown[]): void
        warn(...args: unknown[]): void
        info(...args: unknown[]): void
        time(...args: unknown[]): void
        trace(...args: unknown[]): void
        fileOnly(...args: unknown[]): void
        verboseDangerously(...args: unknown[]): void
        verbose(...args: unknown[]): void
    }
    export namespace Actions {
        export interface AlertActionCreators {
            openAlert(
                key: string,
                alert: ReactElement,
                onDismiss?: () => unknown,
                options?: { dismissable?: boolean },
            ): void
            dismissAlert(key: string): void
            dismissAlerts(): void
            useAlertStore(): unknown
        }

        export interface ToastActionCreators {
            open(
                key: string,
                options: {
                    text: ReactNode
                    icon?:
                        | Components.BaseIconImage
                        | {
                              alt: string
                              src: string
                              type: 'emoji'
                          }
                        | {
                              alt: string
                              src: string
                              type: 'avatar'
                          }
                        | {
                              name: string
                              src: string | null
                              type: 'guild'
                          }
                    iconColor?: any
                    secondaryIconColor?: any
                    variant?: 'default' | 'success' | 'critical'
                    duration?: number
                },
            ): void
            open(options: {
                key: string
                content?: string
                icon?: number | FC
                IconComponent?: Components.BaseIconImage
                iconColor?: string
                containerStyle?: ViewStyle
                toastDurationMs?: number
            }): void
            close(): void
        }

        export interface ActionSheetActionCreators {
            openLazy<T extends ComponentType<any>>(
                sheet: Promise<{ default: T }>,
                key: string,
                props: {
                    impressionName?: string
                    impressionProperties?: AnyObject
                    backdropKind?: string
                    disableHapticOnOpen?: boolean
                    appEntryKey?: string
                } & ComponentProps<T>,
                stackingBehavior?: 'replaceTopSheet' | 'replaceAll' | 'stack',
            ): void
            hideActionSheet(key?: string): void
            hideAllActionSheets(): void
            setActionSheetZIndex(zIndex: number): void
            resetActionSheetsForAppEntryKey(appEntryKey: string): void
        }
    }

    export namespace Components {
        export namespace Styles {
            export type TextType = 'heading' | 'text'
            export type BasicTextSize = 'sm' | 'md' | 'lg'
            export type BasicTextSizeWithExtraLarges =
                | BasicTextSize
                | 'xl'
                | 'xxl'
            export type TextSize = BasicTextSizeWithExtraLarges | 'xs' | 'xxs'
            export type TextWeight = 'normal' | 'medium' | 'semibold' | 'bold'
            export type TextWeightWithExtraBold = TextWeight | 'extrabold'
            export type RedesignTextCategory =
                | 'message-preview'
                | 'channel-title'

            export type TextVariant =
                | `heading-${BasicTextSizeWithExtraLarges}/${TextWeightWithExtraBold}`
                | `text-${TextSize}/${TextWeight}`
                | `display-${BasicTextSize}`
                | `redesign/${RedesignTextCategory}/${TextWeight}`
                | 'redesign/heading-18/bold'
                | 'redesign/heading-18/semibold'
                | 'eyebrow'

            export type TextStyleSheet = Record<TextVariant, TextStyle>
            export type CreateStylesFunction = <
                const S extends Record<
                    string,
                    TextStyle | ViewStyle | ImageStyle
                >,
            >(
                styles: S,
            ) => () => S
        }

        export type UseTooltipFunction = (
            ref: RefObject<View | null>,
            props: UseTooltipFunctionProps,
        ) => unknown

        export interface UseTooltipFunctionProps {
            label: string
            position?: 'top' | 'bottom'
            visible?: boolean
            onPress?: () => void
        }

        export interface BaseButtonProps
            extends PressableProps,
                RefAttributes<View> {
            disabled?: boolean
            size?: ButtonSize
            variant?:
                | 'primary'
                | 'secondary'
                | 'tertiary'
                | 'destructive'
                | 'active'
                | 'expressive'
                | 'primary-overlay'
                | 'secondary-overlay'
            loading?: boolean
            grow?: boolean
            scaleAmountInPx?: number
        }

        export interface ButtonProps extends BaseButtonProps {
            icon?: number
            loading?: boolean
            iconPosition?: 'start' | 'end'
            renderIcon?(): ReactNode
            renderRightIcon?(): ReactNode
            renderShine?(): ReactNode
            renderLinearGradient?(): ReactNode
            cornerRadius?: number
            textStyle?: TextStyle
            loadingColorLight?: string
            loadingColorDark?: string
            text: string
        }

        export type ButtonSize = 'sm' | 'md' | 'lg'
        export type Button = FC<ButtonProps>

        export interface IconButtonProps extends BaseButtonProps {
            icon: number
            label?: string
        }

        export type IconButton = FC<IconButtonProps>

        export interface ImageButtonProps extends BaseButtonProps {
            image: ImageSourcePropType
        }

        export type ImageButton = FC<ImageButtonProps>

        export interface FloatingActionButtonProps {
            icon: number
            onPress: () => void
            disabled?: boolean
            positionBottom?: number
            accessibilityLabel?: string
        }

        export type FloatingActionButton = FC<FloatingActionButtonProps>

        export interface StackProps extends ViewProps {
            spacing?: number
            align?: ViewStyle['alignItems']
            justify?: ViewStyle['justifyContent']
            direction?: 'vertical' | 'horizontal'
        }

        export type Stack = FC<StackProps>

        export interface CardProps extends ViewProps {
            start?: boolean
            end?: boolean
            variant?: 'primary' | 'secondary' | 'transparent'
            border?: 'faint' | 'normal' | 'strong' | 'subtle' | 'none'
            shadow?: 'none' | 'low' | 'medium' | 'high' | 'border' | 'ledge'
            children: ReactNode
        }

        export type Card = FC<CardProps>

        export interface TextFieldProps {
            onChange?: (value: string) => void
            onBlur?: () => void
            onFocus?: () => void

            leadingIcon?: FC
            trailingIcon?: FC
            leadingText?: string
            trailingText?: string
            description?: string
            errorMessage?: string

            isDisabled?: boolean
            focusable?: boolean
            editable?: boolean
            status?: TextFieldStatus

            defaultValue?: string
            value?: string

            placeholder?: string
            placeholderTextColor?: string

            maxLength?: number
            multiline?: boolean

            autoFocus?: boolean
            secureTextEntry?: boolean
            returnKeyType?: RNTextInputProps['returnKeyType']
            isClearable?: boolean
            clearable?: boolean
            onClear?: () => void

            size?: TextFieldSize
            style?: StyleProp<ViewStyle>
        }

        export type TextFieldSize = 'sm' | 'md' | 'lg'

        export type TextFieldStatus = 'default' | 'error'

        export interface TextInputProps extends TextFieldProps {
            label?: string
        }

        export interface TextAreaProps
            extends Omit<TextInputProps, 'multiline'> {}

        export type TextInput = FC<TextInputProps>
        export type TextField = FC<TextFieldProps>
        export type TextArea = FC<TextAreaProps>

        export interface FormSwitchProps extends ViewProps {
            value: boolean
            onValueChange(value: boolean): void
            disabled?: boolean
        }

        export type FormSwitch = FC<FormSwitchProps>

        export interface FormRadioProps {
            selected: boolean | null
        }

        export type FormRadio = FC<FormRadioProps>

        export interface CheckboxProps {
            checked: boolean
            description?: string
            label?: string
            onToggle?: (checked: boolean) => void
            required?: boolean
        }

        export type Checkbox = FC<CheckboxProps>

        export interface ActionSheetProps {
            scrollable?: boolean
            startExpanded?: boolean
            handleDisabled?: boolean
            showGradient?: boolean

            startHeight?: number
            maxHeight?: number
            containerHeight?: number
            contentHeight?: number
            backdropOpacity?: number

            children?: ReactNode
            header?: ReactNode
            footer?: ReactNode
            extraContent?: ReactNode
            backdropChildren?: ReactNode

            handleComponent?: ComponentType<any> | null
            backgroundComponent?: ComponentType<any>

            bodyStyles?: StyleProp<ViewStyle>
            contentStyles?: StyleProp<ViewStyle>
            backgroundStyles?: StyleProp<ViewStyle>
            borderGradient?: string[] | Record<string, any>

            onExpand?: () => void
            onDismiss?: () => void
            animatedIndex?: unknown

            keyboardShouldPersistTaps?: 'always' | 'never' | 'handled' | boolean
            dismissAccessibilityLabel?: string
        }

        export type ActionSheet = ForwardRefExoticComponent<
            ActionSheetProps &
                RefAttributes<{
                    expandActionSheet(): void
                    closeActionSheet(force?: boolean): void
                    collapseActionSheet(): void
                    snapToIndex(index: number): void
                }>
        >

        export type BottomSheet = ActionSheet

        export interface ActionSheetCloseButtonProps
            extends Pick<ComponentProps<IconButton>, 'variant' | 'onPress'> {}

        export type ActionSheetCloseButton = FC<ActionSheetCloseButtonProps>

        export type ActionSheetRow = TableRow
        export type ActionSheetRowIcon = TableRowIcon
        export type ActionSheetRowGroup = TableRowGroup
        export type ActionSheetSwitchRow = TableSwitchRow
        export interface BottomSheetTitleHeaderProps {
            leading?: ReactNode
            title: string
            subtitle?: string
            trailing?: ReactNode
        }

        export type BottomSheetTitleHeader = FC<BottomSheetTitleHeaderProps>

        export type IconSize =
            | 'extraSmall10'
            | 'extraSmall'
            | 'small'
            | 'small20'
            | 'medium'
            | 'large'
            | 'custom'
            | 'refreshSmall16'
            | 'small14'

        export type TableRowVariant = 'default' | 'danger'

        export interface TableCheckboxRowProps
            extends Omit<TableRowProps, 'trailing'> {
            checked: boolean
            value: string
        }

        export type TableCheckboxRow = FC<TableCheckboxRowProps>

        export interface TableRadioGroupProps<T = string>
            extends TableRowGroupProps {
            children: ReactNode
            onChange: (value: T) => void
            value?: T
            defaultValue?: T
        }

        export interface TableRadioRowProps<T = any> extends TableRowProps {
            label: string
            value: T
        }

        export declare function TableRadioGroup<T>(
            props: TableRadioGroupProps<T>,
        ): ReactElement

        export declare function TableRadioRow<T>(
            props: TableRadioRowProps<T>,
        ): ReactElement

        export interface TableRowProps {
            label: ReactNode
            subLabel?: ReactNode
            icon?: ReactNode
            trailing?: ReactNode
            arrow?: boolean
            onPress?: PressableProps['onPress']
            disabled?: boolean
            draggable?: boolean
            dragHandlePressableProps?: PressableProps
            labelLineClamp?: number
            subLabelLineClamp?: number
            start?: boolean
            end?: boolean
            variant?: TableRowVariant
        }

        export interface TableRow extends FC<TableRowProps> {
            Arrow: FC
            Icon: TableRowIcon
            Group: TableRowGroup
            TrailingText: TableRowTrailingText
        }

        export interface TableSwitchRowProps
            extends Omit<TableRowProps, 'trailing'> {
            accessibilityHint?: string
            value: boolean
            onValueChange(value: boolean): void
        }

        export type TableSwitchRow = FC<TableSwitchRowProps>

        export interface TableRowGroupProps {
            title?: string
            description?: string
            hasIcons?: boolean
            accessibilityLabel?: string
            accessibilityRole?: string
            children: ReactNode
        }

        export type TableRowGroup = FC<TableRowGroupProps>

        export interface TableRowGroupTitleProps {
            title: string
        }

        export type TableRowGroupTitle = FC<TableRowGroupTitleProps>

        export type TableRowIconVariant =
            | 'default'
            | 'danger'
            | 'secondary'
            | 'translucent'

        export interface TableRowIconProps {
            source?: ImageSourcePropType
            IconComponent?: BaseIconImage
            variant?: TableRowIconVariant
        }

        export type TableRowIcon = FC<TableRowIconProps>

        export interface TableRowTrailingTextProps {
            text: string
        }

        export type TableRowTrailingText = FC<TableRowTrailingTextProps>

        export interface AlertModalProps {
            title?: ReactNode
            content?: ReactNode
            extraContent?: ReactNode
            actions?: ReactNode
        }

        export type AlertModal = FC<AlertModalProps>

        export type AlertActionButton = Button

        export interface ContextMenuProps {
            title: ReactNode
            triggerOnLongPress?: boolean
            items: Array<ContextMenuItem | ContextMenuItem[]>
            align?: 'left' | 'right' | 'above' | 'below'
            children: (props: Partial<BaseButtonProps>) => ReactNode
        }

        export type ContextMenu = FC<ContextMenuProps>

        export interface ContextMenuItem {
            label: string
            IconComponent?: BaseIconImage
            variant?: 'default' | 'destructive'
            action(): void
        }

        export interface TextProps extends RNTextProps {
            variant?: Styles.TextVariant
            color?: string
            style?: StyleProp<TextStyle>
            lineClamp?: number
            ellipsizeMode?: 'head' | 'middle' | 'tail' | 'clip'
            tabularNumbers?: boolean
            children?: ReactNode
        }

        export type Text = FC<TextProps>

        export interface IntlLinkProps {
            target: string
            children?: ReactNode
        }

        export type IntlLink = FC<IntlLinkProps>

        export interface SliderProps {
            step: number
            value: number
            minimumValue: number
            maximumValue: number
            onValueChange: (value: number) => void
            onSlidingStart?: () => void
            onSlidingComplete?: (value: number) => void
            startIcon?: ReactNode
            endIcon?: ReactNode
        }

        export type Slider = FC<SliderProps>

        export interface NavigatorHeaderProps {
            icon?: ReactNode
            title: string
            subtitle?: string
        }

        export type NavigatorHeader = FC<NavigatorHeaderProps>

        export interface LayerScopeProps {
            children?: ReactNode
            zIndex?: number
        }

        export type LayerScope = FC<LayerScopeProps>

        export interface SegmentedControlItem {
            id: string
            label: string
            page?: ReactNode
            count?: number
            icon?: ReactNode
        }

        export interface UseSegmentedControlStateFunctionProps {
            items: SegmentedControlItem[]
            pageWidth: number
            defaultIndex?: number
            itemSpacing?: number
            onPageChange?: (index: number) => void
            onPageChangeStart?: (index: number, commit: () => void) => void
            onSetActiveIndex?: (index: number) => void
        }

        export interface SegmentedControlState {
            activeIndex: SharedValue<number>
            visiblePageRange: SharedValue<[start: number, end: number]>
            pagerRef: AnimatedRef<ScrollView>
            scrollTarget: SharedValue<number>
            scrollOverflow: SharedValue<number>
            scrollOffset: SharedValue<number>
            items: SegmentedControlItem[]
            itemDimensions: SharedValue<LayoutRectangle[]>
            itemSpacing: number
            pageWidth: number
            pressedIndex: SharedValue<number>
            onPageChangeRef: RefObject<((index: number) => void) | undefined>
            setActiveIndex(
                index: number,
                hapticFeedback?: boolean,
                immediate?: boolean,
            ): void
            setItemDimensions(index: number, dimensions: LayoutRectangle): void
            useReducedMotion: boolean
        }

        export type UseSegmentedControlStateFunction = (
            props: UseSegmentedControlStateFunctionProps,
        ) => SegmentedControlState

        export interface TabsProps {
            state: SegmentedControlState
            grow?: boolean
            formatCount?: (count: number) => string
            simultaneousHandlers?: NativeGesture
            onScrollWorklet?: (offsetX: number) => void
            onEndDrag?: () => void
            variant?: 'gradient-background'
        }

        export type Tabs = FC<TabsProps>

        export interface SegmentedControlPagesProps {
            state: SegmentedControlState
            style?: StyleProp<ViewStyle>
            bounces?: boolean
            nativeGesture?: NativeGesture
            onScrollWorklet?: (event: NativeScrollEvent) => void
            onBeginDragWorklet?: (event: NativeScrollEvent) => void
            onEndDragWorklet?: (event: NativeScrollEvent) => void
        }

        export type SegmentedControlPages = FC<SegmentedControlPagesProps>

        export interface SegmentedControlProps {
            state: SegmentedControlState
            variant?: 'default' | 'experimental_Small' | 'experimental_Large'
            keyboardShouldPersistTaps?: ScrollViewProps['keyboardShouldPersistTaps']
        }

        export type SegmentedControl = FC<SegmentedControlProps>

        export interface BaseIconImageProps extends ImageProps {
            size?: 'xxs' | 'xs' | 'sm' | 'md' | 'lg'
            color?: ColorValue | any
        }

        export type BaseIconImage = FC<BaseIconImageProps>
    }

    export namespace Modules {
        export namespace Settings {
            export interface SettingListRenderer {
                SettingsList: SettingsList
                SearchableSettingsList: SearchableSettingsList
            }

            export interface SettingsListProps {
                containerStyle?: StyleProp<ViewStyle>
                initialSetting?: string
                node: {
                    type: 'list'
                    ListHeaderComponent?: ComponentType
                    ListFooterComponent?: ComponentType
                    sections: Array<{
                        label?: string | ReactNode
                        settings: string[]
                        subLabel?: string | ReactNode
                    }>
                }
            }

            export type SettingsList = MemoExoticComponent<
                FC<SettingsListProps>
            >

            export type SearchableSettingsList = MemoExoticComponent<
                FC<SettingsListProps>
            >

            export interface SettingsSection {
                label: string
                settings: string[]
                index?: number
            }

            interface BaseSettingsItem {
                useTitle: () => string
                parent: string | null
                unsearchable?: boolean
                variant?: Components.TableRowProps['variant']
                IconComponent?: Components.BaseIconImage
                usePredicate?: () => boolean
                useTrailing?: () => ReactNode
                useDescription?: () => string
                useIsDisabled?: () => boolean
            }

            export interface PressableSettingsItem extends BaseSettingsItem {
                type: 'pressable'
                withArrow?: boolean
                onPress?: () => void
            }

            export interface ToggleSettingsItem extends BaseSettingsItem {
                type: 'toggle'
                useValue: () => boolean
                onValueChange?: (value: boolean) => void
            }

            export interface RouteSettingsItem extends BaseSettingsItem {
                type: 'route'
                screen: {
                    route: string
                    getComponent(): ComponentType<
                        StackScreenProps<ReactNavigationParamList>
                    >
                }
            }

            export interface StaticSettingsItem extends BaseSettingsItem {
                type: 'static'
            }

            export type SettingsItem =
                | PressableSettingsItem
                | ToggleSettingsItem
                | RouteSettingsItem
                | StaticSettingsItem
        }
    }

    export namespace Utils {
        export namespace TypedEventEmitter {
            export type DefaultEventMap = [never]
            export type EventMap<T> = Record<keyof T, any[]> | DefaultEventMap
            export type Listener<T, K extends keyof T> = T[K] extends any[]
                ? (...args: T[K]) => void
                : never
        }

        export declare class TypedEventEmitter<
            T extends Record<string, any[]> = Record<string, any[]>,
        > {
            emitter: TypedEventEmitter<T> & {
                setMaxListeners(n: number): void
                getMaxListeners(): number
                prependListener<K extends keyof T>(
                    event: K,
                    listener: TypedEventEmitter.Listener<T, K>,
                ): TypedEventEmitter<T>
                prependOnceListener<K extends keyof T>(
                    event: K,
                    listener: TypedEventEmitter.Listener<T, K>,
                ): TypedEventEmitter<T>
                listeners<K extends keyof T>(
                    event: K,
                ): TypedEventEmitter.Listener<T, K>[]
                rawListeners<K extends keyof T>(
                    event: K,
                ): TypedEventEmitter.Listener<T, K>[]
                eventNames(): (keyof T)[]
            }
            addListener<K extends keyof T>(
                event: K,
                listener: TypedEventEmitter.Listener<T, K>,
            ): this
            on<K extends keyof T>(
                event: K,
                listener: TypedEventEmitter.Listener<T, K>,
            ): this
            once<K extends keyof T>(
                event: K,
                listener: TypedEventEmitter.Listener<T, K>,
            ): this
            removeListener<K extends keyof T>(
                event: K,
                listener: TypedEventEmitter.Listener<T, K>,
            ): this
            off<K extends keyof T>(
                event: K,
                listener: TypedEventEmitter.Listener<T, K>,
            ): this
            removeAllListeners(event?: keyof T): this
            emit<K extends keyof T>(event: K, ...args: T[K]): boolean
            listenerCount<K extends keyof T>(
                event: K,
                listener?: TypedEventEmitter.Listener<T, K>,
            ): number
        }
    }
}

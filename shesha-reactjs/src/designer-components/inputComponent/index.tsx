import { useState, FC, ReactNode, useCallback, useMemo, useRef } from 'react';
import { editorRegistry } from './wrappers';
import { BaseInputProps } from '../settingsInput/interfaces';
import { useFormItem, useShaFormInstance } from '@/providers';
import { Button, Divider, Popover } from 'antd';
import { RollbackOutlined, SyncOutlined } from '@ant-design/icons';
import { useDefaultModelActionsOrUndefined, useDefaultModelPropertyUpdateSubscription } from '../_settings/defaultModelProvider/defaultModelProvider';
import { getValueByPropertyName } from '@/utils/object';
import { renderValueForDisplay } from './utils';
import { isNotNullOrWhiteSpace } from '@/utils';
import { CustomErrorBoundary } from '@/components/customErrorBoundary';

import { isDefined } from '@/utils/nullables';

/** Stable reference so the Popover does not see a new array on every render. */
const POPOVER_TRIGGERS: ('hover' | 'focus' | 'click')[] = ['hover', 'focus', 'click'];

// make value unknown to process any type of value (InputComponent is not generic)
export type InputComponentProps<TValue = unknown> = Omit<BaseInputProps, 'value' | 'onChange'> & {
  value: TValue | undefined;
  onChange?: ((value: TValue | undefined) => void) | undefined;
};

export const InputComponent = <TValue = string>(props: InputComponentProps<TValue>): ReactNode => {
  const { onChange, onChangeSetting } = props;
  const Editor = editorRegistry[props.type] as FC<BaseInputProps> | undefined;
  const tempData = useRef<unknown>(null);
  const [popupOpen, setPopupOpen] = useState(false);
  const { formData, setFormData } = useShaFormInstance();
  const defaultModel = useDefaultModelActionsOrUndefined();
  const { namePrefix } = useFormItem();

  const defaultModelPropertyName = isNotNullOrWhiteSpace(namePrefix) ? namePrefix + '.' + props.propertyName : props.propertyName;

  useDefaultModelPropertyUpdateSubscription(defaultModelPropertyName);

  // do not memoize because default model can be not initialized
  const defaultValue = isDefined(defaultModel)
    ? getValueByPropertyName(defaultModel.getDefaultModel() as Record<string, unknown>, defaultModelPropertyName) as TValue | undefined
    : undefined;

  // Check if the input is in read-only state
  const isReadOnly = props.readOnly === true || props.disabled === true;

  const internalOnChange = useCallback((v: TValue | undefined): void => {
    tempData.current = onChangeSetting?.(v, formData, setFormData, tempData.current);
    onChange?.(v);
  }, [onChange, onChangeSetting, formData, setFormData]);

  const setOverride = useCallback((): void => {
    if (!isReadOnly) {
      internalOnChange(defaultValue);
      setPopupOpen(false);
    }
  }, [defaultValue, internalOnChange, isReadOnly]);
  const resetToDefault = useCallback((): void => {
    if (!isReadOnly) {
      internalOnChange(undefined);
      setPopupOpen(false);
    }
  }, [internalOnChange, isReadOnly]);

  const valueInfo = defaultModel?.getValueInfo(defaultModelPropertyName);
  const isInherited = valueInfo?.state === 'usedDefault';
  const isOverridden = valueInfo?.state === 'usedModel';
  const additionalInfo = defaultModel?.getCurrentValueAdditionalInfo(defaultModelPropertyName);

  // ToDo: AS - review memoize
  const content = useMemo(() => {
    const addInfo = Boolean(additionalInfo) ? (<div>{additionalInfo}</div>) : null;
    const inheritanceInfo1 = isInherited ? `This value inherits from ${valueInfo.latestDefaultModelName}` : isOverridden ? `This value is overridden.` : null;
    const inheritanceInfo2 = isOverridden
      ? <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>Inherited value: {renderValueForDisplay(defaultValue)}</div>
      : null;
    return isNotNullOrWhiteSpace(inheritanceInfo1) || Boolean(inheritanceInfo2) ? (
      <div style={{ width: '100%' }}>
        {isNotNullOrWhiteSpace(props.tooltip) && <div>{props.tooltip}</div>}
        {(isNotNullOrWhiteSpace(props.tooltip) && (Boolean(addInfo) || isNotNullOrWhiteSpace(inheritanceInfo1) || Boolean(inheritanceInfo2))) && <Divider size="small" />}
        {addInfo}
        {(Boolean(addInfo) && (isNotNullOrWhiteSpace(inheritanceInfo1) || Boolean(inheritanceInfo2))) && <Divider size="small" />}
        {isNotNullOrWhiteSpace(inheritanceInfo1) && <div>{inheritanceInfo1}</div>}
        {inheritanceInfo2}
        {!isReadOnly && (
          <div>{isInherited
            ? <Button type="link" onClick={() => setOverride()}><SyncOutlined /> Override inheritance</Button>
            : isOverridden && <Button type="link" onClick={() => resetToDefault()}><RollbackOutlined /> Reset to default</Button>}
          </div>
        )}
      </div>
    ) : null;
  }, [props.tooltip, additionalInfo, isInherited, valueInfo?.latestDefaultModelName, isOverridden, defaultValue, setOverride, resetToDefault, isReadOnly]);

  const newProps = { ...props, defaultModelPropertyName, onChange: internalOnChange } as BaseInputProps;

  if (!isDefined(Editor)) return null;

  if (isDefined(content)) {
    return (
      // `hover` alone made the Override / Reset buttons hard to reach: the popover closed as soon
      // as the pointer left the input on its way to them. `click` keeps it open until dismissed,
      // which also lets inputs with their own popup (colour pickers) be operated comfortably.
      <Popover
        content={content}
        trigger={POPOVER_TRIGGERS}
        onOpenChange={setPopupOpen}
        open={popupOpen}
        autoAdjustOverflow={true}
        placement="topLeft"
        // Long enough that sweeping the pointer down the properties panel to reach a further-down setting
        // no longer pops this open over the settings in between; it only appears once you settle on an input.
        mouseEnterDelay={0.9}
        mouseLeaveDelay={0.2}
      >
        <div> {/* div is required to make Popover work for some input components */}
          <CustomErrorBoundary>
            <Editor key={newProps.id} {...newProps} />
          </CustomErrorBoundary>
        </div>
      </Popover>
    );
  }

  return (
    <Editor {...newProps} />
  );
};

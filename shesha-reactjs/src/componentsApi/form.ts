/** Form operations available to scripts. */
export interface FormApi<Values extends object = object> {
  data: Values;
  getFormData: (() => Values) | undefined;
  setFieldsValue: (values: Values) => void;
  clear: () => void;
  submit: () => void;
}

export interface OptionItem {
  label: string
  value: string
}

export type ShowWhen = Record<string, string[]>

export interface ConditionalOptions {
  when?: ShowWhen
  options: OptionItem[]
}

export interface FieldConfig {
  id: string
  type: 'select' | 'date' | 'radio'
  label: string
  required: boolean
  showWhen?: ShowWhen
  options?: OptionItem[]
  optionsWhen?: ConditionalOptions[]
  defaultValue?: string
}

export type QuoteFormConfig = FieldConfig[]

export type QuoteRoutingConfig = Record<string, string>

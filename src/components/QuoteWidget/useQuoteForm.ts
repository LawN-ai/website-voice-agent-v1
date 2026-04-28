'use client'

import { useMemo, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import type { FieldConfig, OptionItem, QuoteFormConfig, QuoteRoutingConfig } from './types'

function buildDependencyGraph(config: QuoteFormConfig): Record<string, string[]> {
  const graph: Record<string, string[]> = {}
  for (const field of config) {
    const dependencyIds = new Set<string>()
    if (field.showWhen) {
      for (const dependencyId of Object.keys(field.showWhen)) dependencyIds.add(dependencyId)
    }
    if (field.optionsWhen) {
      for (const branch of field.optionsWhen) {
        if (branch.when) {
          for (const dependencyId of Object.keys(branch.when)) dependencyIds.add(dependencyId)
        }
      }
    }
    for (const dependencyId of dependencyIds) {
      if (!graph[dependencyId]) graph[dependencyId] = []
      graph[dependencyId].push(field.id)
    }
  }
  return graph
}

function evaluateCondition(condition: Record<string, string[]>, values: Record<string, string>): boolean {
  return Object.entries(condition).every(([fieldId, allowedValues]) => {
    const currentValue = values[fieldId] ?? ''
    return allowedValues.includes(currentValue)
  })
}

function isFieldVisible(field: FieldConfig, values: Record<string, string>): boolean {
  if (!field.showWhen) return true
  return evaluateCondition(field.showWhen, values)
}

function resolveOptions(field: FieldConfig, values: Record<string, string>): OptionItem[] {
  if (field.options) return field.options
  if (!field.optionsWhen) return []
  for (const branch of field.optionsWhen) {
    if (!branch.when || evaluateCondition(branch.when, values)) return branch.options
  }
  return []
}

function validateDob(value: string): string | null {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value)) {
    return 'Please enter the DOB in correct format "DD/MM/YYYY"'
  }
  const [day, month, year] = value.split('/').map(Number)
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return 'Please enter the DOB in correct format "DD/MM/YYYY"'
  }
  const today = new Date()
  let age = today.getFullYear() - year
  const monthDiff = today.getMonth() - (month - 1)
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) age--
  if (age < 17 || age > 120) {
    return 'You must be between 17 to 120 years old to manage this cover'
  }
  return null
}

function isFieldCompleted(fieldId: string, values: Record<string, string>, errors: Record<string, string>): boolean {
  const isFilled = (values[fieldId] ?? '') !== ''
  const hasError = !!errors[fieldId]
  return isFilled && !hasError
}

function resetDependentFields(
  currentValues: Record<string, string>,
  dependentIds: string[],
  config: QuoteFormConfig
): Record<string, string> {
  const updated = { ...currentValues }
  for (const dependentId of dependentIds) {
    const dependentField = config.find(configField => configField.id === dependentId)
    updated[dependentId] = dependentField?.defaultValue ?? ''
  }
  return updated
}

function clearFieldErrors(
  currentErrors: Record<string, string>,
  fieldId: string,
  dependentIds: string[]
): Record<string, string> {
  const updated = { ...currentErrors }
  delete updated[fieldId]
  for (const dependentId of dependentIds) delete updated[dependentId]
  return updated
}

function applyFieldError(
  currentErrors: Record<string, string>,
  fieldId: string,
  error: string | null
): Record<string, string> {
  if (error === null) {
    const updated = { ...currentErrors }
    delete updated[fieldId]
    return updated
  }
  return { ...currentErrors, [fieldId]: error }
}

export function useQuoteForm(config: QuoteFormConfig, routingConfig: QuoteRoutingConfig) {
  const router = useRouter()

  const dependencyGraph = useMemo(() => buildDependencyGraph(config), [config])

  const initialValues = useMemo(() => {
    const vals: Record<string, string> = {}
    for (const field of config) vals[field.id] = field.defaultValue ?? ''
    return vals
  }, [config])

  const [values, setValues] = useState<Record<string, string>>(initialValues)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const visibleFields = useMemo(
    () => config.filter(field => isFieldVisible(field, values)),
    [config, values]
  )

  const getOptions = useCallback(
    (fieldId: string): OptionItem[] => {
      const matchedField = config.find(configField => configField.id === fieldId)
      if (!matchedField) return []
      return resolveOptions(matchedField, values)
    },
    [config, values]
  )

  const isSubmitEnabled = useMemo(() => {
    const requiredFields = visibleFields.filter(field => field.required)
    return requiredFields.every(field => isFieldCompleted(field.id, values, errors))
  }, [visibleFields, values, errors])

  const handleChange = useCallback(
    (fieldId: string, value: string) => {
      const dependents = dependencyGraph[fieldId] ?? []
      setValues(prev => {
        const withNewValue = { ...prev, [fieldId]: value }
        return resetDependentFields(withNewValue, dependents, config)
      })
      setErrors(prev => clearFieldErrors(prev, fieldId, dependents))
    },
    [config, dependencyGraph]
  )

  const handleBlur = useCallback(
    (fieldId: string) => {
      const field = config.find(configField => configField.id === fieldId)
      if (field?.type !== 'date') return
      const value = values[fieldId] ?? ''
      if (!value) return
      const error = validateDob(value)
      setErrors(prev => applyFieldError(prev, fieldId, error))
    },
    [config, values]
  )

  const handleSubmit = useCallback((): boolean => {
    const route = routingConfig[values['coverType'] ?? '']
    if (route) {
      router.push(route)
      return true
    }
    return false
  }, [values, routingConfig, router])

  return { visibleFields, values, errors, getOptions, isSubmitEnabled, handleChange, handleBlur, handleSubmit }
}

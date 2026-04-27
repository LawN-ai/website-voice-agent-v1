'use client'

import { useMemo, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import type { FieldConfig, OptionItem, QuoteFormConfig, QuoteRoutingConfig } from './types'

function buildDependencyGraph(config: QuoteFormConfig): Record<string, string[]> {
  const graph: Record<string, string[]> = {}
  for (const field of config) {
    const deps = new Set<string>()
    if (field.showWhen) {
      for (const dep of Object.keys(field.showWhen)) deps.add(dep)
    }
    if (field.optionsWhen) {
      for (const branch of field.optionsWhen) {
        if (branch.when) {
          for (const dep of Object.keys(branch.when)) deps.add(dep)
        }
      }
    }
    for (const dep of deps) {
      if (!graph[dep]) graph[dep] = []
      graph[dep].push(field.id)
    }
  }
  return graph
}

function evaluateCondition(condition: Record<string, string[]>, values: Record<string, string>): boolean {
  return Object.entries(condition).every(([fieldId, allowed]) =>
    allowed.includes(values[fieldId] ?? '')
  )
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

export function useQuoteForm(config: QuoteFormConfig, routingConfig: QuoteRoutingConfig) {
  const router = useRouter()

  const dependencyGraph = useMemo(() => buildDependencyGraph(config), [config])

  const initialValues = useMemo(() => {
    const vals: Record<string, string> = {}
    for (const field of config) vals[field.id] = field.defaultValue ?? ''
    return vals
  }, [config])

  // config must be referentially stable; values state is initialised once on mount
  const [values, setValues] = useState<Record<string, string>>(initialValues)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const visibleFields = useMemo(
    () => config.filter(f => !f.showWhen || evaluateCondition(f.showWhen, values)),
    [config, values]
  )

  const getOptions = useCallback(
    (fieldId: string): OptionItem[] => {
      const field = config.find(f => f.id === fieldId)
      return field ? resolveOptions(field, values) : []
    },
    [config, values]
  )

  const isSubmitEnabled = useMemo(
    () =>
      visibleFields
        .filter(f => f.required)
        .every(f => (values[f.id] ?? '') !== '' && !errors[f.id]),
    [visibleFields, values, errors]
  )

  const handleChange = useCallback(
    (fieldId: string, value: string) => {
      const dependents = dependencyGraph[fieldId] ?? []
      setValues(prev => {
        const next = { ...prev, [fieldId]: value }
        for (const dep of dependents) {
          const field = config.find(f => f.id === dep)
          next[dep] = field?.defaultValue ?? ''
        }
        return next
      })
      setErrors(prev => {
        const next = { ...prev }
        delete next[fieldId]
        for (const dep of dependents) delete next[dep]
        return next
      })
    },
    [config, dependencyGraph]
  )

  const handleBlur = useCallback(
    (fieldId: string) => {
      const field = config.find(f => f.id === fieldId)
      if (field?.type !== 'date') return
      const value = values[fieldId] ?? ''
      if (!value) return
      const error = validateDob(value)
      setErrors(prev => {
        if (error === null) {
          const next = { ...prev }
          delete next[fieldId]
          return next
        }
        return { ...prev, [fieldId]: error }
      })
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

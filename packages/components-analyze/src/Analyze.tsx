import React from 'react'
import { cx } from '@mas/shared'
import './analyze.css'

// 每个成员的 JSDoc（/** 说明 */）会自动同步成 dumi 文档 API 表格的「说明」列，
// 解构默认值（x = 'y'）会成为「默认值」列 —— 见 scripts/gen-docs.mjs
export interface AnalyzeProps extends React.HTMLAttributes<HTMLDivElement> {}

export const Analyze = React.forwardRef<HTMLDivElement, AnalyzeProps>(
  ({ className, ...rest }, ref) => {
    return <div ref={ref} className={cx('mas-analyze', className)} {...rest} />
  },
)
// Analyze.displayName = 'Analyze'

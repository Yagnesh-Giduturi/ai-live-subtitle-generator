import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import AppErrorBoundary from './components/AppErrorBoundary.jsx'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('The application root element is missing from index.html.')

createRoot(root).render(
  <AppErrorBoundary>
    <React.StrictMode><App /></React.StrictMode>
  </AppErrorBoundary>,
)


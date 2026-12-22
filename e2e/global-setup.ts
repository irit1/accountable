import { startServices, validateTestDatabase } from './services'

export default async function globalSetup() {
  const services = await startServices(validateTestDatabase(process.env.ACCOUNTABLE_E2E_DB))
  return () => services.stop()
}

import { PRESENTER_SENTINEL } from '@/shared/presenter/model'

/** Presenter entry, loaded by the shell in demo builds only. */
export default function PresenterHost() {
  return <span hidden data-presenter={PRESENTER_SENTINEL} />
}

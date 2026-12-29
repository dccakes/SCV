import { act, fireEvent, screen } from '@testing-library/react'
import { type Dispatch, Profiler, type SetStateAction } from 'react'
import { renderLocalized as render } from 'tests/unit/i18n/render-localized'
import { sharedStyles } from '~/app/utils/shared-styles'
import RsvpPageSkeleton from '~/app/w/[websiteSubUrl]/rsvp/loading'
import { RsvpFormProvider } from '~/components/contexts/rsvp-form-context'
import MainRsvpForm from '~/components/website/forms/main'

const mockMutate = jest.fn()
let capturedOnError: ((error: unknown) => void) | undefined
let capturedOnSuccess: (() => void) | undefined
let capturedSetCurrentStep: Dispatch<SetStateAction<number>> | undefined

jest.mock('~/components/hooks', () => ({
  useConfirmReloadPage: jest.fn(),
}))

jest.mock('~/components/website/forms/multi-step-form', () => {
  return function MockMultistepRsvpForm({
    children,
    setCurrentStep,
  }: {
    children: React.ReactNode
    setCurrentStep: Dispatch<SetStateAction<number>>
  }) {
    capturedSetCurrentStep = setCurrentStep
    return <>{children}</>
  }
})

jest.mock('~/components/website/forms/steps/find-your-invitation', () => {
  return function MockFindYourInvitationForm() {
    return <div>Find invitation</div>
  }
})

jest.mock('~/components/website/forms/steps/confirm-name', () => {
  return function MockConfirmNameForm() {
    return <div>Confirm name</div>
  }
})

jest.mock('~/components/website/forms/steps/event-rsvp', () => {
  return function MockEventRsvpForm() {
    return <div>Event RSVP</div>
  }
})

jest.mock('~/components/website/forms/steps/question-multiple-choice', () => {
  return function MockQuestionMultipleChoice() {
    return <div>Question multiple choice</div>
  }
})

jest.mock('~/components/website/forms/steps/question-short-answer', () => {
  return function MockQuestionShortAnswer() {
    return <div>Question short answer</div>
  }
})

jest.mock('~/components/website/forms/steps/send-rsvp', () => {
  return function MockSendRsvp() {
    return <div>Send RSVP</div>
  }
})

jest.mock('~/components/website/rsvp-confirmation', () => {
  return function MockRsvpConfirmation() {
    return <div>RSVP confirmation</div>
  }
})

jest.mock('~/components/website/forms/submit-busy-message', () => ({
  SubmitBusyMessage: () => <div data-testid='submit-busy-message'>busy</div>,
}))

jest.mock('~/trpc/react', () => ({
  api: {
    website: {
      submitPublicRsvpForm: {
        useMutation: (options: { onError?: (error: unknown) => void; onSuccess?: () => void }) => {
          capturedOnError = options.onError
          capturedOnSuccess = options.onSuccess

          return {
            mutate: mockMutate,
            isPending: false,
          }
        },
      },
    },
  },
}))

describe('Main RSVP layout', () => {
  beforeEach(() => {
    mockMutate.mockReset()
    capturedOnError = undefined
    capturedOnSuccess = undefined
    capturedSetCurrentStep = undefined
  })

  it('should label the RSVP form and close control in Spanish', () => {
    render(
      <MainRsvpForm
        weddingData={{ events: [], website: { generalQuestions: [] } } as never}
        basePath='/wedding'
      />,
      'es'
    )
    expect(screen.getByRole('heading', { name: 'Confirmar asistencia' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cerrar formulario' })).toBeInTheDocument()
  })

  it('should open the RSVP form without an infinite update loop', () => {
    // Stop a runaway effect before it can hang the test runner.
    let renders = 0
    const guard = () => {
      renders += 1
      if (renders > 20) throw new Error('RSVP form did not settle')
    }
    render(
      <Profiler id='rsvp' onRender={guard}>
        <RsvpFormProvider>
          <MainRsvpForm
            weddingData={{ events: [], website: { generalQuestions: [] } } as never}
            basePath='/wedding'
          />
        </RsvpFormProvider>
      </Profiler>
    )

    expect(screen.getByRole('heading', { name: 'RSVP' })).toBeInTheDocument()
  })

  it('uses a mobile-first responsive width contract for the main form', () => {
    const { container } = render(
      <MainRsvpForm
        weddingData={{ events: [], website: { generalQuestions: [] } } as never}
        basePath='/wedding'
      />
    )

    const form = container.querySelector('form')
    expect(form).not.toBeNull()
    const classTokens = form?.className.split(' ') ?? []
    expect(classTokens).toContain('w-full')
    expect(classTokens).toContain('max-w-[450px]')
    expect(classTokens).not.toContain('w-[450px]')
  })

  it('reserves top space so content clears the fixed progress bar', () => {
    const { container } = render(
      <MainRsvpForm
        weddingData={{ events: [], website: { generalQuestions: [] } } as never}
        basePath='/wedding'
      />
    )

    // The form's wrapper pads the top to clear the fixed "RSVP" header bar,
    // otherwise the first step's copy renders underneath it.
    const wrapper = container.querySelector('form')?.parentElement
    expect(wrapper?.className.split(' ')).toContain('pt-24')
  })

  it('keeps loaded and loading close controls clear of the language toggle', () => {
    const renderedForm = render(
      <MainRsvpForm
        weddingData={{ events: [], website: { generalQuestions: [] } } as never}
        basePath='/wedding'
      />
    )

    expect(screen.getByRole('button', { name: 'Close RSVP form' })).toHaveClass('right-20')
    renderedForm.unmount()

    const { container } = render(<RsvpPageSkeleton />)
    expect(container.querySelector('svg')).toHaveClass('right-20')
  })

  it('uses responsive side pane footer widths for mobile screens', () => {
    expect(sharedStyles.sidebarFormWidth).toContain('w-full')
    expect(sharedStyles.sidebarFormWidth).toContain('max-w-')
    expect(sharedStyles.sidebarFormWidth).not.toContain('w-[525px]')
  })

  it('keeps progress in normal flow when embedded below wedding navigation', () => {
    render(
      <MainRsvpForm
        weddingData={{ events: [], website: { generalQuestions: [] } } as never}
        basePath='/wedding'
        embedded
      />
    )
    const progress = screen.getByRole('heading', { name: 'RSVP' }).parentElement
    expect(progress).not.toHaveClass('fixed')
    expect(progress).toHaveClass('relative')
  })

  it('renders inline submit errors without using window alert', () => {
    const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => undefined)

    const { container } = render(
      <MainRsvpForm
        weddingData={{ events: [], website: { generalQuestions: [] } } as never}
        basePath='/wedding'
      />
    )

    const form = container.querySelector('form')
    expect(form).not.toBeNull()
    fireEvent.submit(form as HTMLFormElement)
    act(() => {
      capturedOnError?.({ message: 'RSVP service unavailable' })
    })

    expect(screen.getByRole('alert')).toHaveTextContent('RSVP service unavailable')
    expect(alertSpy).not.toHaveBeenCalled()

    alertSpy.mockRestore()
  })

  it('does not show the unsent RSVP confirmation after submission is complete', () => {
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true)

    const { container } = render(
      <MainRsvpForm
        weddingData={
          { events: [], website: { subUrl: 'our-wedding', generalQuestions: [] } } as never
        }
        basePath='#wedding'
      />
    )

    expect(capturedSetCurrentStep).toBeDefined()
    expect(capturedOnSuccess).toBeDefined()

    const form = container.querySelector('form')
    expect(form).not.toBeNull()
    act(() => {
      capturedSetCurrentStep?.(3)
    })
    fireEvent.submit(form as HTMLFormElement)
    expect(mockMutate).toHaveBeenCalledWith({
      subUrl: 'our-wedding',
      rsvpResponses: [],
      answersToQuestions: [],
    })

    act(() => {
      capturedOnSuccess?.()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Close RSVP form' }))

    expect(confirmSpy).not.toHaveBeenCalled()

    confirmSpy.mockRestore()
  })

  it('shows the unsent RSVP confirmation while submission is still in progress', () => {
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(false)

    render(
      <MainRsvpForm
        weddingData={
          { events: [], website: { subUrl: 'our-wedding', generalQuestions: [] } } as never
        }
        basePath='#wedding'
      />
    )

    expect(capturedSetCurrentStep).toBeDefined()
    act(() => {
      capturedSetCurrentStep?.(2)
    })
    fireEvent.click(screen.getByRole('button', { name: 'Close RSVP form' }))

    expect(confirmSpy).toHaveBeenCalledWith('Are you sure? Your RSVP has not been sent.')

    confirmSpy.mockRestore()
  })

  describe('when the RSVP submit fails', () => {
    const renderForm = () =>
      render(
        <MainRsvpForm
          weddingData={{ events: [], website: { generalQuestions: [] } } as never}
          basePath='/wedding'
        />
      )

    it('shows the translated busy message, not the server English text, when rate limited', () => {
      renderForm()

      act(() => {
        capturedOnError?.({
          message: 'Too many requests. Please try again later.',
          data: { code: 'TOO_MANY_REQUESTS' },
        })
      })

      expect(screen.getByTestId('submit-busy-message')).toBeInTheDocument()
      expect(screen.queryByText(/too many requests/i)).not.toBeInTheDocument()
    })

    it('still shows the error text for any other failure', () => {
      renderForm()

      act(() => {
        capturedOnError?.({
          message: 'RSVP service unavailable',
          data: { code: 'INTERNAL_SERVER_ERROR' },
        })
      })

      expect(screen.getByRole('alert')).toHaveTextContent('RSVP service unavailable')
      expect(screen.queryByTestId('submit-busy-message')).not.toBeInTheDocument()
    })

    it('clears the busy message once a later submit succeeds', () => {
      renderForm()

      act(() => {
        capturedOnError?.({ message: 'x', data: { code: 'TOO_MANY_REQUESTS' } })
      })
      expect(screen.getByTestId('submit-busy-message')).toBeInTheDocument()

      act(() => {
        capturedOnSuccess?.()
      })

      expect(screen.queryByTestId('submit-busy-message')).not.toBeInTheDocument()
    })
  })
})

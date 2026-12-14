import { fireEvent, render, screen } from '@testing-library/react'
import { Upload } from '../src/Upload'
import { uploadFile } from '../src/uploader'

jest.mock('../src/uploader', () => ({
  uploadFile: jest.fn(),
}))

const mockUploadFile = jest.mocked(uploadFile)

function getFileInput(container: HTMLElement): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('File input not found')
  return input
}

describe('Upload', () => {
  beforeEach(() => {
    mockUploadFile.mockReset()
  })

  it('renders the default trigger and applies input options', () => {
    const { container } = render(<Upload action="/upload" accept="image/*" multiple />)
    const trigger = screen.getByRole('button')
    const input = getFileInput(container)

    expect(trigger.textContent).toContain('点击或拖拽文件到此处上传')
    expect(input?.getAttribute('accept')).toBe('image/*')
    expect(input?.multiple).toBe(true)
  })

  it('does not open the file picker when disabled', () => {
    const { container } = render(<Upload action="/upload" disabled />)
    const input = getFileInput(container)
    const click = jest.spyOn(input, 'click')

    expect(screen.getByRole('button').getAttribute('tabindex')).toBe('-1')
    expect(input.disabled).toBe(true)
    fireEvent.click(screen.getByRole('button'))
    fireEvent.keyDown(screen.getByRole('button'), { key: 'Enter' })
    expect(click).not.toHaveBeenCalled()
  })

  it('sends selected files with upload options and reports progress and success', async () => {
    const file = new File(['image data'], 'photo.png', { type: 'image/png' })
    const onProgress = jest.fn()
    const onSuccess = jest.fn()
    const response = { status: 201, data: { id: 'asset-1' } }
    mockUploadFile.mockImplementation((_input, options) => {
      options.onProgress?.(40)
      return Promise.resolve(response)
    })

    const { container } = render(
      <Upload
        action="/upload"
        fieldName="asset"
        data={{ category: 'photos' }}
        headers={{ Authorization: 'token' }}
        withCredentials
        onProgress={onProgress}
        onSuccess={onSuccess}
      />,
    )
    fireEvent.change(getFileInput(container), { target: { files: [file] } })

    expect(mockUploadFile).toHaveBeenCalledWith(
      { file, fieldName: 'asset', data: { category: 'photos' } },
      {
        action: '/upload',
        headers: { Authorization: 'token' },
        withCredentials: true,
        onProgress: expect.any(Function),
      },
    )
    expect(onProgress).toHaveBeenCalledWith(file, 40)
    expect(await screen.findByText('✓')).toBeTruthy()
    expect(onSuccess).toHaveBeenCalledWith(file, response)
  })

  it('shows an error status and calls onError when an upload fails', async () => {
    const file = new File(['content'], 'document.txt')
    const error = new Error('Upload failed')
    const onError = jest.fn()
    mockUploadFile.mockRejectedValue(error)

    const { container } = render(<Upload action="/upload" onError={onError} />)
    fireEvent.change(getFileInput(container), { target: { files: [file] } })

    expect(await screen.findByTitle('Upload failed')).toBeTruthy()
    expect(onError).toHaveBeenCalledWith(file, error)
  })
})

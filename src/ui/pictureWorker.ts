import { problem, scriptError } from '../boot/problems';

/** One drawing, one answer. A browser can refuse the worker or the message before an event ever comes. */
export async function pictureFrom<T>(program: string, order: unknown): Promise<T> {
  let url: string | undefined;
  let worker: Worker | undefined;
  try {
    return await new Promise<T>((resolve, reject) => {
      url = URL.createObjectURL(new Blob([program], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = ({ data }) => (data instanceof Error ? reject(data) : resolve(data));
      worker.onerror = (e) => {
        e.preventDefault();
        reject(scriptError(e));
      };
      worker.onmessageerror = () => reject(new Error('The picture did not come out'));
      worker.postMessage(order);
    });
  } catch (error) {
    problem('worker', error);
    throw error;
  } finally {
    worker?.terminate();
    if (url) URL.revokeObjectURL(url);
  }
}

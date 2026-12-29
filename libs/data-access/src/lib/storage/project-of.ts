import type { Project, ProjectId } from '@tt/domain';
import type { Repositories } from './database';

/** The project of an entry or task. `undefined` if it has none, or the project was deleted. */
export async function projectOf(
  { projectId }: { readonly projectId?: ProjectId },
  { projects }: Pick<Repositories, 'projects'>,
): Promise<Project | undefined> {
  return projectId === undefined ? undefined : projects.get(projectId);
}

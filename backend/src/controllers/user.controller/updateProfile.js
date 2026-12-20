import { fail, str } from "../../errors/AppError.js";
import { userRepository } from "../../repositories/user.repository.js";
import { userView } from "../../services/user.service.js";

export async function updateProfile(request, response) {
  const user = await userRepository.updateName(
    request.userId,
    str(request.body.name, "name", 80),
  );
  if (!user) fail(401, "Sign in to continue");
  response.json(await userView(user));
}

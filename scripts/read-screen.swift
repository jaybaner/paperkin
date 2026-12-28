// Prints the words visible in a screenshot. Used to prove the app is not blank.
import Foundation
import Vision
let request = VNRecognizeTextRequest()
try VNImageRequestHandler(url: URL(fileURLWithPath: CommandLine.arguments[1])).perform([request])
for line in request.results ?? [] { print(line.topCandidates(1).first?.string ?? "") }

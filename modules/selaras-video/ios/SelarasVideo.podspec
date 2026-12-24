Pod::Spec.new do |s|
  s.name           = 'SelarasVideo'
  s.version        = '1.0.0'
  s.summary        = 'Potong, warnai, dan ekspor video untuk Selaras'
  s.author         = 'Selaras'
  s.homepage       = 'https://github.com/nandachazta60-prog/NeedFeedFujifilm'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
